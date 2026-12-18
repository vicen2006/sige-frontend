// Respuesta paginada del contrato (docs/api-contrato.md)
export interface Pagina<T> {
  contenido: T[];
  pagina: number; // 0-based, como la API
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}
