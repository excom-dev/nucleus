// Simple dev import utility for quark package
export function importDev(callback: (module: any) => void) {
  // In development mode, we might want to load additional debugging utilities
  // For now, we'll provide a minimal stub that can be expanded later
  if (import.meta.env?.DEV) {
    // Provide basic debugging functionality
    const debugModule = {
      incrementNumberOfPaints: (element: any) => {
        // Stub implementation for paint counting
      },
      appendToAttribute: (element: any, attr: string, value: string) => {
        // Stub implementation for debug attributes
        if (element && element.setAttribute) {
          const current = element.getAttribute(attr) || '';
          element.setAttribute(attr, current + value);
        }
      }
    };
    callback(debugModule);
  }
}