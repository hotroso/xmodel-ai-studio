import { authService, API_URL, SCHEMA } from "./authService";

// Backend API Helper (v2.0 — uses JWT Bearer auth via authService)
class BackendAPI {
  private baseURL: string;
  private schema: string;

  constructor(baseURL: string = API_URL, schema: string = SCHEMA) {
    this.baseURL = baseURL;
    this.schema = schema;
  }

  private getHeaders(contentType: string | null = 'application/json'): Record<string, string> {
    const headers: Record<string, string> = {
      ...authService.getAuthHeaders(),
      'X-Schema': this.schema,
    };
    if (contentType) {
      headers['Content-Type'] = contentType;
    }
    return headers;
  }

  private handleUnauthorized(response: Response) {
    if (response.status === 401) {
      authService.notifyUnauthorized();
    }
  }

  // CRUD Operations
  async get(table: string, filters: Record<string, any> = {}): Promise<any> {
    const params = new URLSearchParams(filters);
    const url = `${this.baseURL}/rest/v1/${table}?${params}`;
    const response = await fetch(url, {
      headers: this.getHeaders()
    });
    this.handleUnauthorized(response);
    if (!response.ok) throw new Error(`GET failed: ${response.statusText}`);
    return response.json();
  }

  async create(table: string, data: any): Promise<any> {
    const response = await fetch(`${this.baseURL}/rest/v1/${table}`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    this.handleUnauthorized(response);
    if (!response.ok) throw new Error(`POST failed: ${response.statusText}`);
    return response.json();
  }

  async update(table: string, filters: Record<string, any>, data: any): Promise<any> {
    const params = new URLSearchParams(filters);
    const url = `${this.baseURL}/rest/v1/${table}?${params}`;
    const response = await fetch(url, {
      method: 'PATCH',
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    this.handleUnauthorized(response);
    if (!response.ok) throw new Error(`PATCH failed: ${response.statusText}`);
    return response.json();
  }

  async delete(table: string, filters: Record<string, any>): Promise<any> {
    const params = new URLSearchParams(filters);
    const url = `${this.baseURL}/rest/v1/${table}?${params}`;
    const response = await fetch(url, {
      method: 'DELETE',
      headers: this.getHeaders()
    });
    this.handleUnauthorized(response);
    if (!response.ok) throw new Error(`DELETE failed: ${response.statusText}`);
    return response.json();
  }

  // File Operations
  async uploadImage(file: File | Blob): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${this.baseURL}/images`, {
      method: 'POST',
      headers: this.getHeaders(null),
      body: formData
    });
    this.handleUnauthorized(response);
    if (!response.ok) throw new Error(`Image upload failed: ${response.statusText}`);
    return response.json();
  }
}

export default BackendAPI;
