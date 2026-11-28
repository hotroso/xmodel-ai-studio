// Backend API Helper
class BackendAPI {
  private baseURL: string;
  private apiKey: string;
  private schema: string;

  constructor(baseURL: string, apiKey: string, schema: string = 'default') {
    this.baseURL = baseURL;
    this.apiKey = apiKey;
    this.schema = schema;
  }

  private getHeaders(contentType: string | null = 'application/json'): Record<string, string> {
    const headers: Record<string, string> = {
      'apikey': this.apiKey,
      'X-Schema': this.schema
    };
    if (contentType) {
      headers['Content-Type'] = contentType;
    }
    return headers;
  }

  // CRUD Operations
  async get(table: string, filters: Record<string, any> = {}): Promise<any> {
    const params = new URLSearchParams(filters);
    const url = `${this.baseURL}/rest/v1/${table}?${params}`;
    const response = await fetch(url, {
      headers: this.getHeaders()
    });
    if (!response.ok) throw new Error(`GET failed: ${response.statusText}`);
    return response.json();
  }

  async create(table: string, data: any): Promise<any> {
    const response = await fetch(`${this.baseURL}/rest/v1/${table}`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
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
      headers: { 'apikey': this.apiKey },
      body: formData
    });
    if (!response.ok) throw new Error(`Image upload failed: ${response.statusText}`);
    return response.json();
  }

  async uploadDocument(file: File | Blob, fileName?: string): Promise<any> {
    const formData = new FormData();
    if (fileName) {
      formData.append('file', file, fileName);
    } else {
      formData.append('file', file);
    }

    const response = await fetch(`${this.baseURL}/storage`, {
      method: 'POST',
      headers: { 'apikey': this.apiKey },
      body: formData
    });
    if (!response.ok) throw new Error(`Document upload failed: ${response.statusText}`);
    return response.json();
  }

  async downloadDocument(hash: string): Promise<Blob> {
    const response = await fetch(`${this.baseURL}/storage/${hash}`, {
      headers: this.getHeaders()
    });
    if (!response.ok) throw new Error(`Download failed: ${response.statusText}`);
    return response.blob();
  }
}

export default BackendAPI;
