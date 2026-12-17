export {}

declare global {
  type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
  class Image {
    private constructor();
    readonly attachmentId: string;
    readonly path: string;
    readonly width: number;
    readonly height: number;
  }
  function inspect(...values: unknown[]): void;
  class ToolCallError extends Error {
    readonly name: "ToolCallError";
    readonly toolName: string;
  }
  interface ToolsSdk {}
  const tools: ToolsSdk;
  function help(args?: { group?: string }): Promise<string>;
}

declare global {
  interface ToolsSdk {
    apply_patch(args: {
      /** Patch text: start with *** Begin Patch and end with *** End Patch. Use *** Add File: path with + lines; *** Update File: path, optionally followed by *** Move to: path, with @@ or @@ context and space-prefixed context, + added, or - removed lines; *** End of File anchors the last hunk to the file end. Use *** Delete File: path to delete. Paths are relative to the Session working directory. */
      input: string;
      /** The narrowest wider sandbox mode for a one-shot retry of the exact operation the sandbox just denied; the retry asks the user for approval. */
      sandbox_permissions?: "workspace-write" | "danger-full-access";
      /** Required with sandbox_permissions: one sentence for the user explaining why this exact file operation needs the wider access. Use the language of the user’s current request. */
      justification?: string;
    } & Record<string, JsonValue>): Promise<{
      phase: "commit";
      cancelled: boolean;
      operations: ({
        index: number;
        kind: "add" | "update" | "delete" | "move";
        path: string;
        destination?: string;
        patchLine: number;
        status: "completed" | "failed" | "unknown" | "skipped";
        code?: string;
        message?: string;
        hunkLine?: number;
        changes?: ({
          path: string;
          before: string | null;
          after: string | null;
        })[];
      })[];
      affectedPaths: string[];
    }>;
    edit(args: {
      /** Path to edit, resolved by the filesystem backend. Provide `file_path` before `old_string` and `new_string` in the arguments. */
      file_path: string;
      /** Literal text to replace. */
      old_string: string;
      /** Literal replacement text. Use an empty string to delete the match. */
      new_string: string;
      /** Replace all matches. Defaults to false; when false, old_string must appear exactly once. */
      replace_all?: boolean;
      /** The narrowest wider sandbox mode for a one-shot retry of the exact operation the sandbox just denied; the retry asks the user for approval. */
      sandbox_permissions?: "workspace-write" | "danger-full-access";
      /** Required with sandbox_permissions: one sentence for the user explaining why this exact file operation needs the wider access. Use the language of the user’s current request. */
      justification?: string;
    } & Record<string, JsonValue>): Promise<{
      /** Canonical absolute path in the filesystem execution world. */
      path: string;
      before: string;
      after: string;
    }>;
    glob(args: {
      /** Glob pattern to match file paths against (e.g. "**\/*.ts", "src/**\/*.test.js"). A pattern with no "/" matches the basename at any depth, so "*" and "*.ts" both search the whole tree; include a separator to anchor the depth. */
      pattern: string;
      /** Directory to search in. Defaults to the session workspace; a relative path resolves against it. */
      path?: string;
    } & Record<string, JsonValue>): Promise<{
      root: string;
      paths: string[];
      /** Ripgrep's diagnostics for what it could not search, present only when part of the search failed; the paths are everything ripgrep found in the paths it could search. Empty when ripgrep printed no diagnostics. */
      incomplete?: string;
    }>;
    grep(args: {
      /** Regular expression to search for (ripgrep syntax). */
      pattern: string;
      /** File or directory to search. Defaults to the session workspace; a relative path resolves against it. */
      path?: string;
      /** One glob filter for which files to search (e.g. "*.ts", "*.{js,jsx}"). Not a list; negation is not supported. */
      include?: string;
    } & Record<string, JsonValue>): Promise<{
      matches: {
        path: string;
        lineNumber: number;
        line: string;
      }[];
      /** Ripgrep's diagnostics for what it could not search, present only when part of the search failed; the matches are everything ripgrep found in the paths it could search. Empty when ripgrep printed no diagnostics. */
      incomplete?: string;
    }>;
    read(args: {
      /** Path to read, resolved by the filesystem backend. */
      file_path: string;
      /** 1-based first line to return. Defaults to 1. */
      offset?: number;
      /** Maximum number of lines to return. Defaults to 2000. */
      limit?: number;
    } & Record<string, JsonValue>): Promise<{
      /** Canonical absolute path in the filesystem execution world. */
      path: string;
      offset: number;
      lines: {
        number: number;
        text: string;
      }[];
      totalLines: number;
    }>;
    read_image(args: {
      /** Path to the image file, resolved by the filesystem backend. */
      file_path: string;
    } & Record<string, JsonValue>): Promise<Image>;
    write(args: {
      /** Path to write, resolved by the filesystem backend. Provide `file_path` before `content` in the arguments. */
      file_path: string;
      /** Full UTF-8 text content to write. */
      content: string;
      /** The narrowest wider sandbox mode for a one-shot retry of the exact operation the sandbox just denied; the retry asks the user for approval. */
      sandbox_permissions?: "workspace-write" | "danger-full-access";
      /** Required with sandbox_permissions: one sentence for the user explaining why this exact file operation needs the wider access. Use the language of the user’s current request. */
      justification?: string;
    } & Record<string, JsonValue>): Promise<{
      /** Canonical absolute path in the filesystem execution world. */
      path: string;
      operation: "create" | "update";
      before: string | null;
      after: string;
    }>;
  }
}
declare global {
  interface ToolsSdk {
    job_kill(args: {
      /** Job id returned by the tool that started the background work. */
      job_id: string;
      /** Optional short reason, recorded in the log and forwarded to the job. */
      reason?: string;
    } & Record<string, JsonValue>): Promise<{
      outcome: "cancellation-requested" | "already-finished";
      job: {
        id: string;
        kind: string;
        label: string;
        status: "running" | "stopping" | "completed" | "killed" | "failed";
        detail?: string;
        startedAt: number;
        finishedAt?: number;
      };
    }>;
    job_list(args: Record<string, JsonValue>): Promise<({
      id: string;
      kind: string;
      label: string;
      status: "running" | "stopping" | "completed" | "killed" | "failed";
      detail?: string;
      startedAt: number;
      finishedAt?: number;
    })[]>;
    job_output(args: {
      /** Job id returned by the tool that started the background work. */
      job_id: string;
      /** Block until the job finishes or the timeout expires; a timed-out wait leaves the job running. Defaults to false. */
      wait?: boolean;
      /** Max wait in milliseconds with wait: true. Defaults to and is capped by configuration. */
      timeout_ms?: number;
    } & Record<string, JsonValue>): Promise<{
      text: string;
      job: {
        id: string;
        kind: string;
        label: string;
        status: "running" | "stopping" | "completed" | "killed" | "failed";
        detail?: string;
        startedAt: number;
        finishedAt?: number;
      };
    }>;
    pwsh(args: {
      /** Clear, concise description of what this command does in active voice, 5-10 words (shown in the UI). Examples: "ls" → "List files in current directory"; "git status" → "Show working tree status"; "Get-Process" → "List running processes". */
      description: string;
      /** The PowerShell command to execute. */
      command: string;
      /** Timeout in milliseconds. The executor applies its configured default and cap; on expiry the command moves to the background as a job instead of being killed. */
      timeoutMs?: number;
      /** Working directory for this command. Defaults to the session workspace; a relative path is resolved against it. */
      workdir?: string;
      /** Run in the background and return a job id immediately (collect with job_output, stop with job_kill). No timeout applies. */
      run_in_background?: boolean;
      /** The narrowest wider sandbox mode for a one-shot retry of the exact command the sandbox just denied; the retry asks the user for approval. */
      sandbox_permissions?: "workspace-write" | "danger-full-access";
      /** Required with sandbox_permissions: one sentence for the user explaining why this exact command needs the wider access. Use the language of the user’s current request. */
      justification?: string;
    } & Record<string, JsonValue>): Promise<{
      kind: "background";
      jobId: string;
      cwd: string;
    } | {
      kind: "promoted";
      cwd: string;
      jobId: string;
      timeoutMs: number;
      output: string;
    } | {
      kind: "foreground";
      cwd: string;
      exitCode: number | null;
      signal: string | null;
      timedOut: boolean;
      aborted: boolean;
      stopped?: string;
      timeoutMs: number;
      stdout: {
        text: string;
        truncated: boolean;
        spillPath?: string;
      };
      stderr: {
        text: string;
        truncated: boolean;
        spillPath?: string;
      };
      sandbox?: {
        mode: string;
        denied: boolean;
        enforcement?: string;
        runnerFailed?: boolean;
      };
    }>;
  }
}
declare global {
  interface ToolsSdk {
    web_fetch(args: {
      /** The HTTP(S) URL to fetch. */
      url: string;
    } & Record<string, JsonValue>): Promise<{
      url: string;
      statusCode: number;
      body: {
        kind: "html";
        content: string;
      } | {
        kind: "text";
        content: string;
      };
      truncated: boolean;
    }>;
  }
}
declare global {
  interface ToolsSdk {
    ask_user_question(args: {
      /** Questions to ask the user before continuing. */
      questions: ({
        /** Stable id for this question; echoed in the answer. */
        id: string;
        /** The specific question to ask the user. */
        question: string;
        /** Optional short heading for the question, such as "Confirm" or "Choose Mode". */
        header?: string;
        /** Optional choices to show the user. If you recommend one, put it first and append "(Recommended)" to that label. */
        options?: ({
          /** Short user-facing option label. */
          label: string;
          /** One sentence explaining the tradeoff or impact. */
          description?: string;
        } & Record<string, JsonValue>)[];
        /** Whether the user may select more than one option. Defaults to false. */
        multi_select?: boolean;
      } & Record<string, JsonValue>)[];
    } & Record<string, JsonValue>): Promise<{
      answers: {
        id: string;
        selected: string[];
        custom?: string;
      }[];
    }>;
  }
}
declare global {
  interface ToolsSdk {
    create_goal(args: {
      /** The concrete completion objective inferred from the direct human request. */
      objective: string;
      /** Optional positive safe-integer limit on automatic continuation rounds. */
      max_goal_rounds?: number;
    } & Record<string, JsonValue>): Promise<{
      goal: null;
    } | {
      goal: {
        id: string;
        revision: number;
        objective: string;
        phase: "active" | "paused" | "blocked" | "complete";
        roundsStarted: number;
        maxGoalRounds: number;
        blockedReason?: {
          code: string;
          message: string;
        };
      };
      activation: "armed" | "disarmed";
    }>;
    get_goal(args: Record<string, JsonValue>): Promise<{
      goal: null;
    } | {
      goal: {
        id: string;
        revision: number;
        objective: string;
        phase: "active" | "paused" | "blocked" | "complete";
        roundsStarted: number;
        maxGoalRounds: number;
        blockedReason?: {
          code: string;
          message: string;
        };
      };
      activation: "armed" | "disarmed";
    }>;
    schedule_create(args: {
      /** Task name of at most 120 characters in the user's language: action plus object. Omit timing, status, ids, and bracketed suffixes. */
      title: string;
      /** Instruction delivered at each occurrence. */
      prompt: string;
      /** Supported RFC 5545 subset: one DTSTART line, a newline, and one RRULE line. DTSTART ends in Z for UTC or carries TZID with an IANA time zone; a fixed offset such as UTC+5 is Etc/GMT-5, with the sign reversed. DTSTART must name an existing local time. A TZID rule keeps local clock time across daylight-saving changes; generated nonexistent local times are skipped, and repeated ones occur once, at the earlier instant. DTSTART may be in the past; delivery starts with the first occurrence after creation. A one-time delivery is RRULE:FREQ=DAILY;COUNT=1. No SECONDLY; BYSECOND takes one value. COUNT is at most 1000; use UNTIL for longer rules. MINUTELY and HOURLY accept no BY parts, so select clock times with DAILY or WEEKLY plus BYHOUR and BYMINUTE. BYMONTHDAY and ordinal BYDAY require MONTHLY or YEARLY; BYYEARDAY and BYWEEKNO require YEARLY. Ordinal BYDAY cannot combine with BYWEEKNO. Each FREQ period allows at most 10080 candidates before BYSETPOS, which accepts at most 31 values. UNTIL is a UTC instant ending in Z. Example: "DTSTART;TZID=Asia/Singapore:20260901T080000\nRRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1" */
      rrule: string;
      /** this_session delivers to this session; new_once delivers to the same new session every time, opened at the first delivery; new opens a different new session for every delivery. New sessions use this session's working directory and preset. With this_session or new_once, a delivery waits until the previous one finishes, and only the latest occurrence that passed meanwhile is delivered. Use this_session for reminders and for follow-ups to this conversation; use new_once or new for independent work, such as a recurring report, and whenever the user asks for a new conversation. */
      target: "this_session" | "new_once" | "new";
    } & Record<string, JsonValue>): Promise<{
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "rrule";
      rrule: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "cron";
      expression: string;
      timeZone: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "every";
      everySeconds: number;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "after";
      afterSeconds: number;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "at";
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "daily";
      time: string;
      timeZone: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "weekly";
      time: string;
      timeZone: string;
      weekdays: number[];
    } | {
      code: "invalid_prompt" | "invalid_rule" | "invalid_time_zone" | "not_future" | "frequency_too_high" | "subagent_session" | "internal_error";
      message: string;
    }>;
    schedule_edit(args: {
      /** Task id. */
      id: string;
      /** update applies the provided fields, at least one; delete removes the task. */
      action: "update" | "delete";
      /** Task name of at most 120 characters in the user's language: action plus object. Omit timing, status, ids, and bracketed suffixes. */
      title?: string;
      /** New instruction delivered at each occurrence. */
      prompt?: string;
      /** New recurrence in the schedule_create rrule format. */
      rrule?: string;
      /** Omit to retain the destination and its creation settings. Providing target replaces them; new_once reserves a different Session. New targets capture this Session's working directory and preset. Choices are the same as schedule_create. */
      target?: "this_session" | "new_once" | "new";
      /** false pauses the task; true resumes only if its timing has a future occurrence. Otherwise provide a new rrule. */
      active?: boolean;
      /** updatedAt from the latest result that returned this task; if the task changed after that result, the result is schedule_conflict and nothing changes. */
      expectedUpdatedAt?: string;
    } & Record<string, JsonValue>): Promise<{
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "rrule";
      rrule: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "cron";
      expression: string;
      timeZone: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "every";
      everySeconds: number;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "after";
      afterSeconds: number;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "at";
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "daily";
      time: string;
      timeZone: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "weekly";
      time: string;
      timeZone: string;
      weekdays: number[];
    } | {
      id: string;
      deleted: true;
    } | {
      id: string;
      code: "schedule_not_found";
    } | {
      id: string;
      code: "schedule_conflict";
    } | {
      code: "invalid_selector" | "invalid_prompt" | "invalid_rule" | "invalid_time_zone" | "not_future" | "frequency_too_high" | "subagent_session" | "internal_error";
      message: string;
    }>;
    schedule_list(args: {
      /** true for active tasks only; false for paused and ended tasks only; omitted for all tasks. */
      active?: boolean;
      /** Page size from 1 to 500; defaults to 100. */
      limit?: number;
      /** Number of tasks to skip; defaults to 0. */
      offset?: number;
    } & Record<string, JsonValue>): Promise<{
      items: ({
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "rrule";
        rrule: string;
      } | {
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "cron";
        expression: string;
        timeZone: string;
      } | {
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "every";
        everySeconds: number;
      } | {
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "after";
        afterSeconds: number;
      } | {
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "at";
      } | {
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "daily";
        time: string;
        timeZone: string;
      } | {
        id: string;
        title: string;
        prompt: string;
        scheduledAt: string;
        scheduledAtLocal: string;
        target: {
          kind: "session";
          sessionId: string;
        } | {
          kind: "new_once";
          sessionId: string;
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        } | {
          kind: "new";
          create: {
            cwd?: string;
            agentPreset?: string;
          };
        };
        status: "active" | "paused" | "ended";
        updatedAt?: string;
        lastDelivery?: {
          scheduledAt: string;
          deliveredAt: string;
          targetSessionId: string;
        };
        kind: "weekly";
        time: string;
        timeZone: string;
        weekdays: number[];
      })[];
      shown: number;
      total: number;
      limit: number;
      offset: number;
    } | {
      code: "invalid_rule" | "subagent_session" | "internal_error";
      message: string;
    }>;
    schedule_view(args: {
      /** Task id. */
      id: string;
    } & Record<string, JsonValue>): Promise<{
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "rrule";
      rrule: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "cron";
      expression: string;
      timeZone: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "every";
      everySeconds: number;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "after";
      afterSeconds: number;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "at";
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "daily";
      time: string;
      timeZone: string;
    } | {
      id: string;
      title: string;
      prompt: string;
      scheduledAt: string;
      scheduledAtLocal: string;
      target: {
        kind: "session";
        sessionId: string;
      } | {
        kind: "new_once";
        sessionId: string;
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      } | {
        kind: "new";
        create: {
          cwd?: string;
          agentPreset?: string;
        };
      };
      status: "active" | "paused" | "ended";
      updatedAt?: string;
      lastDelivery?: {
        scheduledAt: string;
        deliveredAt: string;
        targetSessionId: string;
      };
      kind: "weekly";
      time: string;
      timeZone: string;
      weekdays: number[];
    } | {
      id: string;
      code: "schedule_not_found";
    } | {
      code: "subagent_session" | "internal_error";
      message: string;
    }>;
    todo_write(args: {
      /** The COMPLETE task list, replacing any previous list. */
      todos: ({
        /** What the task is — a short imperative line. */
        content: string;
        /** pending (not started) | in_progress (now) | completed (done). */
        status: "pending" | "in_progress" | "completed";
      })[];
    } & Record<string, JsonValue>): Promise<{
      todos: ({
        content: string;
        status: "pending" | "in_progress" | "completed";
      })[];
      counts: {
        pending: number;
        inProgress: number;
        completed: number;
      };
    }>;
    update_goal(args: {
      /** Exact id returned by get_goal. */
      goal_id: string;
      /** Exact positive revision returned by get_goal. */
      revision: number;
      /** edit, pause, and resume require a direct top-level human request. complete and blocked are also allowed during an automatic continuation of this goal; blocked is rejected before the configured minimum round count. */
      action: "edit" | "pause" | "resume" | "complete" | "blocked";
      /** Replacement objective; valid only with action edit. */
      objective?: string;
      /** Replacement cap; valid only with action edit. */
      max_goal_rounds?: number;
      /** Required only with action blocked: the concrete condition that persisted across rounds and blocks progress. */
      blocked_reason?: string;
    } & Record<string, JsonValue>): Promise<{
      goal: null;
    } | {
      goal: {
        id: string;
        revision: number;
        objective: string;
        phase: "active" | "paused" | "blocked" | "complete";
        roundsStarted: number;
        maxGoalRounds: number;
        blockedReason?: {
          code: string;
          message: string;
        };
      };
      activation: "armed" | "disarmed";
    }>;
  }
}
declare global {
  interface ToolsSdk {
    list_agents(args: Record<string, JsonValue>): Promise<{
      running: number;
      limit: number;
      agents: ({
        name: string;
        status: "running" | "inactive" | "corrupt" | "unsupported" | "unavailable";
        description?: string;
      })[];
    }>;
    list_subagent_models(args: {
      /** Provider id from the no-argument listing. */
      provider?: string;
      /** Exact model id; requires provider. */
      model?: string;
    } & Record<string, JsonValue>): Promise<string>;
    send_message(args: {
      /** The name of another agent in your subagent tree, as shown by list_agents. */
      agent: string;
      /** The message to deliver to the agent. */
      message: string;
    } & Record<string, JsonValue>): Promise<{
      messageId: string;
    }>;
    subagent(args: {
      /** A short (3-5 word) description of the delegated task, for display. Use the language of the user's current request. */
      description: string;
      /** Optional short name for the subagent, unique among the subagents you create: lower-case letters, digits, and hyphens, starting with a letter, at most 32 characters; lead is reserved for the root agent. Omitted names default to agent-1, agent-2, and so on. */
      name?: string;
      /** The complete, self-contained task for the subagent. It does not share this conversation's context, so include everything it needs. */
      prompt: string;
      /** LLM provider id for the subagent. Set it with `model` only when the task requires a specific model. Use a provider id listed by `list_subagent_models`. */
      provider?: string;
      /** Model id within that provider; requires `provider`. */
      model?: string;
      /** Reasoning effort id; requires `provider` and `model`. Omit to use that model's default effort. */
      reasoning_effort?: string;
    } & Record<string, JsonValue>): Promise<{
      kind: "activation";
      name: string;
    }>;
    subagent_fork(args: {
      /** A short (3-5 word) description of the delegated task, for display. Use the language of the user's current request. */
      description: string;
      /** Optional short name for the subagent, unique among the subagents you create: lower-case letters, digits, and hyphens, starting with a letter, at most 32 characters; lead is reserved for the root agent. Omitted names default to agent-1, agent-2, and so on. */
      name?: string;
      /** The task for the subagent. It already sees this conversation's completed turns, so build on them freely and state only what is new. */
      prompt: string;
    } & Record<string, JsonValue>): Promise<{
      kind: "activation";
      name: string;
    }>;
    wait_agent(args: {
      /** Wait duration in milliseconds, from 10000 through 3600000. Defaults to 30000. */
      timeout_ms?: number;
    } & Record<string, JsonValue>): Promise<{
      timedOut: boolean;
    }>;
  }
}
declare global {
  interface ToolsSdk {
    skill(args: {
      /** The exact skill name from the available skills list. */
      name: string;
    } & Record<string, JsonValue>): Promise<{
      name: string;
      provider: string;
      resourceBase?: {
        kind: "directory";
        path: string;
        host?: string;
      } | {
        kind: "url";
        url: string;
      } | {
        kind: "opaque";
        description: string;
      };
      content: string;
    }>;
  }
}
declare global {
  interface ToolsSdk {
    present(args: {
      /** Usually the 1-2 most important deliverables; at most 4 per call. */
      files: {
        /** Path of an existing regular file. Relative paths use the Session working directory. */
        path: string;
        /** Brief description for the user. */
        description?: string;
      }[];
    } & Record<string, JsonValue>): Promise<{
      turn: number;
      files: {
        path: string;
        description?: string;
      }[];
    }>;
  }
}
declare global {
  interface ToolsSdk {
    plugin_manager(args: {
      /** Management operation. */
      action: "list_plugins" | "list_bundles" | "set_plugin" | "set_bundle" | "install_bundle" | "remove_bundle" | "list_version_exemptions" | "set_version_exemption";
      /** Plugin entry id, bundle package name, or installation spec, according to action. For an Official catalog entry, pass list_bundles installTarget.spec to install_bundle. */
      target?: string;
      /** Required for set operations; defaults to true for installation. For set_version_exemption, true grants and false revokes. */
      enabled?: boolean;
      /** For set_version_exemption: exact DSH version from list_version_exemptions. Target must be the manifest package-name@version, not an alias or version range. */
      runtimeVersion?: string;
      /** For granting an exemption: true only after warning the user about possible crashes and data loss and receiving explicit permission for this exact plugin/runtime pair. General installation permission is not enough. */
      acceptRisk?: boolean;
      /** For install_bundle: pass names from pendingBuilds only after the user explicitly approves running their install scripts in the conversation. This grants persistent permission for this profile. */
      approvedBuilds?: string[];
      /** For install_bundle: the npm registry URL asked first, when the user names one; otherwise the configured registry is asked, and its configured fallbacks while a registry is unreachable. */
      registry?: string;
      /** Zero-based list offset; defaults to 0. */
      offset?: number;
      /** List page size, from 1 to 100; defaults to 25. */
      limit?: number;
    } & Record<string, JsonValue>): Promise<string>;
  }
}

async function positive() {
  const readResult = await tools.read({ file_path: 'hello.txt' })
  const lines: { number: number; text: string }[] = readResult.lines
  const total: number = readResult.totalLines
  await tools.read({ file_path: 'hello.txt', offset: 2, limit: 5 })
  const image: Image = await tools.read_image({ file_path: 'pixel.png' })
  const attachmentId: string = image.attachmentId
  const delivered = await tools.present({ files: [{ path: 'hello.txt' }] })
  const deliveredCount: number = delivered.files.length
}
void positive

// @ts-expect-error intentionally invalid usage
void tools.read({})
// @ts-expect-error intentionally invalid usage
void tools.read({ file_path: 7 })
// @ts-expect-error intentionally invalid usage
void tools.read({ file_path: "hello.txt" }).then(result => { const content: string = result.content; return content })
// @ts-expect-error intentionally invalid usage
void tools.read_image({ file_path: "pixel.png" }).then(image => { const note: string = image.note; return note })
// @ts-expect-error intentionally invalid usage
void tools.present({ files: [{ path: "hello.txt" }] }).then(result => { const lineNumber: number = result.lines; return lineNumber })
