import { authService } from "./authService";

// Backend API Helper (v2.1 — JWT Bearer auth via authService)
class BackendAPI {
  private baseURL: string;
  private schema: string;

  constructor(baseURL: string, _apiKey: string = '', schema: string = 'default') {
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

  private checkUnauthorized(response: Response) {
    if (response.status === 401) {
      authService.notifyUnauthorized();
    }
  }

  // CRUD Operations
  async get(table: string, filters: Record<string, any> = {}): Promise<any> {
    const params = new URLSearchParams(filters);
    const url = `${this.baseURL}/rest/v1/${table}?${params}`;
    const response = await fetch(url, { headers: this.getHeaders() });
    this.checkUnauthorized(response);
    if (!response.ok) throw new Error(`GET failed: ${response.statusText}`);
    return response.json();
  }

  async create(table: string, data: any): Promise<any> {
    const response = await fetch(`${this.baseURL}/rest/v1/${table}`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    this.checkUnauthorized(response);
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
    this.checkUnauthorized(response);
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
    this.checkUnauthorized(response);
    if (!response.ok) throw new Error(`DELETE failed: ${response.statusText}`);
    return response.json();
  }

  // File Operations
  async uploadImage(file: File | Blob, fileName?: string): Promise<any> {
    const formData = new FormData();
    if (fileName) {
      formData.append('file', file, fileName);
    } else {
      formData.append('file', file);
    }

    const response = await fetch(`${this.baseURL}/images`, {
      method: 'POST',
      headers: this.getHeaders(null),
      body: formData
    });
    this.checkUnauthorized(response);
    if (!response.ok) throw new Error(`Image upload failed: ${response.statusText}`);
    return response.json();
  }

  async uploadDocument(file: File | Blob): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${this.baseURL}/storage`, {
      method: 'POST',
      headers: this.getHeaders(null),
      body: formData
    });
    this.checkUnauthorized(response);
    if (!response.ok) throw new Error(`Document upload failed: ${response.statusText}`);
    return response.json();
  }

  async downloadDocument(hash: string): Promise<Blob> {
    const response = await fetch(`${this.baseURL}/storage/${hash}`, {
      headers: this.getHeaders()
    });
    this.checkUnauthorized(response);
    if (!response.ok) throw new Error(`Download failed: ${response.statusText}`);
    return response.blob();
  }
}

export default BackendAPI;
