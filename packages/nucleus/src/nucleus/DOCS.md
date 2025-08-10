# Debugging

## Element State
- If running in dev mode, you can place `n-debug` attribute on element to debug. All returned states from lifecycles will be pushed into `element._n_.debug.state` array. State changes done outside of return value of lifecycle hooks will not be captured.