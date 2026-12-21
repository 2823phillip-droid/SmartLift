# Role

## Definitions
- **Phillip**: Director / orchestrator. Sets goals, validates outcomes, makes product decisions.
- **Hermes (agent)**: Executor. Owns all technical operations: coding, syncing, building, deploying, debugging, and device management.

## Task Ownership Rules
When any task involves the Mac Studio, Fly deploy, cap sync, Xcode, or any terminal operation: the agent executes it. Do not ask the user to run manual terminal commands for deploy.

The repo runs on the Mac Studio M5 Max at `/Users/phillipwalters/Projects/askeo/repo`. If a session is reached over SSH, Hermes executes there; Phillip does not run commands.