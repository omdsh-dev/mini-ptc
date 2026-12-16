import type { SessionHeader, SessionId } from '@deepseek-ai/dsh-session'
import { SessionDataService } from '@deepseek-ai/dsh-session-data'
import type {
  ReadonlySessionData,
  SessionData,
  SessionDataCreateOptions,
  SessionDataReadOptions,
  SessionDataWriteOptions,
} from '@deepseek-ai/dsh-session-data'

const TEST_PERSISTENCE_FORBIDDEN = new Error(
  'The test session-data service must not open or create Sessions.',
)

/** Uses the real state registry while deliberately providing no Session storage. */
class TestSessionData extends SessionDataService {
  protected override async createData(
    header: SessionHeader,
    _options: SessionDataCreateOptions,
  ): Promise<SessionData> {
    this.assertLive(header.id)
    await Promise.resolve()
    throw TEST_PERSISTENCE_FORBIDDEN
  }

  public override open(
    _id: SessionId,
    _options: SessionDataWriteOptions,
  ): Promise<SessionData>
  public override open(
    _id: SessionId,
    _options: SessionDataReadOptions,
  ): Promise<ReadonlySessionData>
  public override async open(
    id: SessionId,
    _options: SessionDataWriteOptions | SessionDataReadOptions,
  ): Promise<SessionData | ReadonlySessionData> {
    this.assertLive(id)
    await Promise.resolve()
    throw TEST_PERSISTENCE_FORBIDDEN
  }
}

export { TestSessionData }
