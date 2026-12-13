// Adds our own properties to Express's Request type.
declare global {
  namespace Express {
    interface Request {
      /** Set by the request-id middleware, e.g. "BRD-QXKZTA". */
      id: string;
    }
  }
}

export {};
