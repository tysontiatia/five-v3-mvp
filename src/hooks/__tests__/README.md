# Tests

This directory contains Jest tests for the useGameTiming hook.

## Key Test Files:

- `useGameTiming.resume.spec.ts` - Tests the hook's behavior when resuming from background
- `useGameTiming.edges.spec.ts` - Tests edge cases like submitting at phase boundaries

To run these tests:

```bash
npm test src/hooks/__tests__/useGameTiming.resume.spec.ts
npm test src/hooks/__tests__/useGameTiming.edges.spec.ts
```

Note that these tests require Jest with React Native Testing Library.
