# Build with Codex evidence pack

This pack maps the four requested judging criteria to the repository and the current verification run. The session record includes the Git history, commands, outputs, and verification limits. [Session record](docs/codex-session-logs.md)

| Judging criterion | Repository evidence |
| --- | --- |
| Lifecycle Coverage | The eight stages below connect problem discovery, acceptance criteria, implementation, verification, review, documentation, handoff, and CI. |
| Codex Capability Use | The workspace agent inspected source and history, edited regression checks and documentation, executed Node tests and Git diff checks, and launched headless Chrome against a static local origin. |
| Model & Reasoning-Effort Discipline | The matrix gives proposed effort levels and the tradeoff at each stage. Session metadata identifies a GPT-6-based Codex agent. An exact model variant and effort setting are unavailable, and historical CLI invocations are unverified. |
| Engineering Craft | The suite uses Node built-ins and exercises production helpers and OTP handlers. CI uses Node 20 and read-only repository permissions. Architecture and security notes explain storage, sync, simulations, and observed limitations. |

## Lifecycle and reasoning-effort matrix

Low, Medium, and High are proposed settings for replaying this work with Codex CLI. The activity column records what can be traced to the current workspace run or Git history.

| Stage | Proposed effort and why | Codex CLI capability to use | Observed activity or artifact |
| --- | --- | --- | --- |
| Understand | Medium. Trace both roles through one entry point and reconcile older descriptions with running code. | Repository inspection with `rg`, file reads, and `git log --oneline`. | Read the README, architecture, contributor rules, test file, and source. Compared storage, workflow actions, translation tables, and dependency declarations. |
| Plan | Medium. Translate the four criteria into verifiable deliverables and define what a Node suite and browser startup check can establish. | Repository inspection and scoped implementation planning. | Preserved the app entry point and used CI, smoke tests, and documentation for the requested changes. |
| Build | Medium. Reuse production behavior in tests while isolating browser startup and external services. | Workspace edits and targeted source inspection. | Added tests for structure, translation row parity, HTML escaping, OTP rejection, and quantity checks. Existing app features remain traceable to commits such as `bc70b84` and `bc62b5e`. |
| Test | High. Check negative and positive controls and distinguish mocked handler behavior from browser behavior. | Node test execution and headless browser verification. | Twelve groups passed locally. Chrome loaded the local page with external resources blocked and reached manifest generation. See the session record for limits. |
| Review | High. Cross-check security claims at input, rendering, storage, and network boundaries. | Scoped diff review, `git diff --check`, and source inspection. | Identified the SMS zero-quantity path and local storage trust limits. The security review records each with the corresponding control. |
| Document | Medium. Reconcile live keys, role behavior, milestone names, and the palette with the actual implementation. | Repository reads and documentation edits. | Updated the architecture, wrote the security review, and recorded real commands and outputs. |
| Ship | Low. Verify file scope and record what is ready for handoff. | Git status and diff checks plus final smoke run. | Deliverables are in the working tree. Hosted deployment and GitHub run status remain unverified for this revision. |
| Automate | Low. Wire the repeatable dependency-free command into standard branch events. | Workflow editing and local execution of the job's smoke command. | CI targets pushes and pull requests to `main`, sets up Node.js 20, and checks document integrity and smoke coverage. |

[Architecture](ARCHITECTURE.md) · [Security review](docs/security-review.md) · [CI workflow](.github/workflows/ci.yml) · [Contributor rules](AGENTS.md)
