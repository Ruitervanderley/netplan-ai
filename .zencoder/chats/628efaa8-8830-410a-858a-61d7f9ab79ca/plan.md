# Spec and build

## Agent Instructions

Ask the user questions when anything is unclear or needs their input. This includes:

- Ambiguous or incomplete requirements
- Technical decisions that affect architecture or user experience
- Trade-offs that require business context

Do not make assumptions on important decisions — get clarification first.

---

## Workflow Steps

### [x] Step: Technical Specification

Assess the task's difficulty, as underestimating it leads to poor outcomes.

- easy: Straightforward implementation, trivial bug fix or feature
- medium: Moderate complexity, some edge cases or caveats to consider
- hard: Complex logic, many caveats, architectural considerations, or high-risk changes

Create a technical specification for the task that is appropriate for the complexity level:

- Review the existing codebase architecture and identify reusable components.
- Define the implementation approach based on established patterns in the project.
- Identify all source code files that will be created or modified.
- Define any necessary data model, API, or interface changes.
- Describe verification steps using the project's test and lint commands.

Save the output to `d:\PROJETOS\netplan-ai\.zencoder\chats\628efaa8-8830-410a-858a-61d7f9ab79ca/spec.md` with:

- Technical context (language, dependencies)
- Implementation approach
- Source code structure changes
- Data model / API / interface changes
- Verification approach

---

### [ ] Step: Implementation

1. **Remove Automatic Room Detection Trigger**: Remove the `useEffect` from `App.tsx` that automatically calls `handleAutoDetectRooms`.
2. **Remove Auto-Detected Rooms Cleanup**: Update `handleAutoDetectRooms` if necessary to ensure it doesn't accidentally wipe rooms when not desired, or keep it as a purely manual trigger.
3. **Update UI Labels**: (Optional) Update Toolbar subtext to be more explicit about manual detection.
4. **Update Features Documentation**: Update `APP_FEATURES.md`.
5. **Verification**: Manually test the manual detection tool and confirm no auto-detection occurs.
