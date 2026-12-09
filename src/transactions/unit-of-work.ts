/** Opaque context shared by module operations that participate in one transaction. */
export interface UnitOfWork { readonly transaction: unique symbol }
