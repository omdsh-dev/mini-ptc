import { ToolCallId } from '@deepseek-ai/dsh-llm'
import { SessionSeq } from '@deepseek-ai/dsh-session'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { PreToolDecision } from '@deepseek-ai/dsh-tools'
import { describe, expect, it } from 'vitest'

import { evaluateFirstProgram, miniPtcGuidance } from '#src/runtime'

const ALLOW_DECISION: PreToolDecision = { kind: 'allow' }
const makeSessionSeq = SessionSeq
const makeToolCallId = ToolCallId
const FIRST_HELP_EVENT_SEQ_NUMBER = 101
const FAILED_HELP_EVENT_SEQ_NUMBER = 102
const FIRST_HELP_EVENT_SEQ = makeSessionSeq(FIRST_HELP_EVENT_SEQ_NUMBER)
const FAILED_HELP_EVENT_SEQ = makeSessionSeq(FAILED_HELP_EVENT_SEQ_NUMBER)
const TEST_CALL_ID = makeToolCallId('fixture-call')
const TEST_EVENT_TIME = 1

describe('format-aware discovery guidance', () => {
  it('requires inspecting help results because completion values are discarded', () => {
    expect.hasAssertions()
    expect(miniPtcGuidance()).toContain(
      'The first program in each session must be exactly `inspect(await tools.help({}))`',
    )
    expect(miniPtcGuidance()).toContain(
      'After discovery, call `inspect(await tools.help({ group }))`',
    )
    expect(miniPtcGuidance()).toContain(
      'program completion values are discarded',
    )
  })
})

type DiscoveryEvent = SessionEvent<'tool/ptc-dispatch'>

interface DiscoveryFixture {
  readonly events: readonly DiscoveryEvent[]
  readonly ownedSeqs: readonly SessionSeq[]
}

function dispatchEvent(
  seq: SessionSeq,
  name: string,
  isError: boolean,
): DiscoveryEvent {
  return {
    type: 'tool/ptc-dispatch',
    seq,
    time: TEST_EVENT_TIME,
    data: {
      rootCallId: TEST_CALL_ID,
      parentCallId: TEST_CALL_ID,
      subCallId: TEST_CALL_ID,
      name,
      arguments: {},
      isError,
      content: [],
    },
  }
}

async function runPolicy(
  code: string,
  fixture: DiscoveryFixture,
  withAgent = true,
): Promise<PreToolDecision> {
  const agent = {
    session: {
      readEvents: async (): Promise<readonly SessionEvent[]> => {
        await Promise.resolve()
        return fixture.events
      },
      isOwnSeq: (seq: SessionSeq): boolean => fixture.ownedSeqs.includes(seq),
    },
  }
  const next = async (): Promise<PreToolDecision> => {
    await Promise.resolve()
    return ALLOW_DECISION
  }
  if (!withAgent) {
    const decision = await evaluateFirstProgram(
      { name: 'run_code', arguments: { code } },
      next,
    )
    return decision
  }
  const decision = await evaluateFirstProgram(
    { name: 'run_code', arguments: { code }, agent },
    next,
  )
  return decision
}

describe('first-program guard', () => {
  it('requires own successful help-directory dispatch before later programs', async () => {
    expect.hasAssertions()
    const helpEvent = dispatchEvent(FIRST_HELP_EVENT_SEQ, 'help', false)
    const failedEvent = dispatchEvent(FAILED_HELP_EVENT_SEQ, 'help', true)
    const unrelatedEvent = dispatchEvent(FIRST_HELP_EVENT_SEQ, 'fs_read', false)
    const empty: DiscoveryFixture = { events: [], ownedSeqs: [] }
    const externalHelp: DiscoveryFixture = {
      events: [helpEvent],
      ownedSeqs: [],
    }
    const failedHelp: DiscoveryFixture = {
      events: [failedEvent],
      ownedSeqs: [FAILED_HELP_EVENT_SEQ],
    }
    const unrelatedSuccess: DiscoveryFixture = {
      events: [unrelatedEvent],
      ownedSeqs: [FIRST_HELP_EVENT_SEQ],
    }
    const ownedHelp: DiscoveryFixture = {
      events: [helpEvent],
      ownedSeqs: [FIRST_HELP_EVENT_SEQ],
    }
    const nonDiscoveryProgram = 'return await tools.fs_read({ path: "a" })'
    const outcomes = await Promise.all([
      runPolicy('inspect(await tools.help({}))', empty),
      runPolicy('await tools.help({})', empty),
      runPolicy('return await tools.help({ group: "fs" })', empty),
      runPolicy(nonDiscoveryProgram, empty),
      runPolicy(nonDiscoveryProgram, externalHelp),
      runPolicy(nonDiscoveryProgram, failedHelp),
      runPolicy(nonDiscoveryProgram, unrelatedSuccess),
      runPolicy(nonDiscoveryProgram, ownedHelp),
      runPolicy(nonDiscoveryProgram, empty, false),
    ])
    expect(outcomes.map((outcome) => outcome.kind)).toStrictEqual([
      'allow',
      'deny',
      'deny',
      'deny',
      'deny',
      'deny',
      'deny',
      'allow',
      'deny',
    ])
  })
})
