# Debugging

## Element Effects
- If running in dev mode, you can place `n-debug` attribute on element to debug. All returned effects from lifecycles will be pushed into `element._n_.debug.effects` array. Effect changes done outside of return value of lifecycle hooks will not be captured.