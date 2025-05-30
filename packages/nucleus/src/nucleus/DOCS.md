# Debugging

## Element State
- Can set `VITE_NUCLEUS_DEBUG_STATE=true` in env file and place `n-debug-state` attribute on element to debug. All returned states from lifecycles will be pushed into `element._n_.debug.state` array. State changes done outside of return value of lifecycle hooks will not be captured.