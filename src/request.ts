/**
 * One PTC run request: resolved budget, directory, policy, and bindings.
 *
 * @module mini-ptc/request
 */

import type { Context } from '@deepseek-ai/cordis'
import type {
  PtcBindingFunction,
  PtcRunRequest,
  PtcRuntime,
} from '@deepseek-ai/dsh-ptc-runtime'
import type { SandboxPolicyService } from '@deepseek-ai/dsh-sandbox-policy'
import type { ToolRunContext } from '@deepseek-ai/dsh-tools'
import type { WorkingDirectoryService } from '@deepseek-ai/dsh-working-directory'

import { ERROR_CLASS, ERROR_MEMBER, TOOLS_GLOBAL } from './bindings.ts'
import type { ResolvedConfig } from './config.ts'

const NO_CWD: string | undefined = undefined
const NO_POLICY: PtcRunRequest['sandboxPolicy'] = undefined

/** Options for one request construction. */
interface RequestOptions {
  runtime: PtcRuntime
  config: ResolvedConfig
  program: string
  timeoutMs: number | undefined
  cwd: string | undefined
  sandboxPolicy: PtcRunRequest['sandboxPolicy']
  functions: Record<string, PtcBindingFunction>
  signal: AbortSignal
}

/** Resolved session directory and file policy for one program. */
interface ExecutionContext {
  cwd: string | undefined
  sandboxPolicy: PtcRunRequest['sandboxPolicy']
}

function buildRequest(options: RequestOptions): PtcRunRequest {
  const {
    runtime,
    config,
    program,
    timeoutMs,
    cwd,
    sandboxPolicy,
    functions,
    signal,
  } = options
  const request: PtcRunRequest = {
    program,
    bindings: [
      {
        global: TOOLS_GLOBAL,
        functions,
        errorClass: { name: ERROR_CLASS, memberNameProperty: ERROR_MEMBER },
      },
    ],
    signal,
  }
  if (runtime.timeout !== undefined) {
    request.timeoutMs = Math.min(
      timeoutMs ?? config.timeoutMs,
      config.maxTimeoutMs,
    )
  }
  if (cwd !== undefined) {
    request.cwd = cwd
  }
  if (sandboxPolicy !== undefined) {
    request.sandboxPolicy = sandboxPolicy
  }
  return request
}

/** Read the session directory through the optional host service. */
async function resolveCwd(
  directories: WorkingDirectoryService | undefined,
  exec: ToolRunContext,
): Promise<string | undefined> {
  if (directories === undefined || exec.agent === undefined) {
    return NO_CWD
  }
  const cwd = await directories.ensure(exec.agent, exec.signal)
  return cwd
}

/** Read the standing file policy through the optional host service. */
function resolvePolicy(
  policies: SandboxPolicyService | undefined,
  exec: ToolRunContext,
): PtcRunRequest['sandboxPolicy'] {
  if (policies === undefined) {
    return NO_POLICY
  }
  if (exec.agent === undefined) {
    return policies.resolve()
  }
  return policies.resolve({ session: exec.agent.session })
}

/** Resolve the calling session's directory and standing sandbox policy. */
async function resolveExecutionContext(
  ctx: Context,
  exec: ToolRunContext,
): Promise<ExecutionContext> {
  const directories: WorkingDirectoryService | undefined =
    ctx.get('workingDirectory')
  const policies: SandboxPolicyService | undefined = ctx.get('sandboxPolicy')
  const cwd = await resolveCwd(directories, exec)
  const sandboxPolicy = resolvePolicy(policies, exec)
  return { cwd, sandboxPolicy }
}

export { buildRequest, resolveExecutionContext }
export type { ExecutionContext, RequestOptions }
