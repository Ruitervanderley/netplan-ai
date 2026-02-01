# Technical Specification - Disable Automatic Room Detection

The user wants to disable the automatic detection of rooms that occurs whenever walls are moved or added. Room detection should only happen when explicitly requested by the user.

## Technical Context
- **Language**: TypeScript/React
- **Architecture**: Hook-based state management (`useProjectState`, `useProjectActions`).
- **Relevant Files**:
    - `App.tsx`: Contains the `useEffect` that triggers auto-detection.
    - `hooks/useProjectActions.ts`: Contains `handleAutoDetectRooms`.
    - `components/Toolbar.tsx`: Contains the UI for manual detection.
    - `APP_FEATURES.md`: Needs updating to reflect the change.

## Implementation Approach
1. **Remove Automatic Trigger**: Delete the `useEffect` in `App.tsx` that calls `actions.handleAutoDetectRooms()`.
2. **Clean up `handleAutoDetectRooms`**: Ensure it's still available for manual triggering if needed, but primarily focus on the fact that it won't run automatically anymore.
3. **Keep Manual Detection**: The "Detect Area" tool in the toolbar (mode `DETECT_ROOM`) which uses `handleDetectRoomAtPoint` will remain active.
4. **Update Documentation**: Update `APP_FEATURES.md` to indicate that room detection is now manual.

## Source Code Structure Changes
No new files will be created.

## Data Model / API / Interface Changes
No changes to types or interfaces.

## Verification Approach
1. **Manual Verification**: 
    - Draw walls to form a closed loop. Verify that no room is automatically created.
    - Click the "Detect Area" tool in the toolbar and click inside the closed loop. Verify that the room is detected and created.
    - Move a wall of an existing room. Verify that the room doesn't "auto-heal" or duplicate automatically (though it might still be there if it was manual). Actually, current auto-rooms are overwritten on every detection. If we stop auto-detection, existing auto-rooms will stay until deleted or until a new detection is triggered manually.
    - NOTE: `handleAutoDetectRooms` currently filters out auto-rooms and replaces them. If we don't call it, the `rooms` array will stay as is.

2. **Linting**: Run `npm run lint` (or equivalent) to ensure no unused variables or broken code.
