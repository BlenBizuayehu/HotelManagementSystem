// Backend API address. Set VITE_API_BASE_URL in Vercel (for example https://your-backend.onrender.com/api).
// In local development it falls back to the local backend.
const configured = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined;

export const API_BASE_URL: string = (configured || 'http://127.0.0.1:5000/api').replace(/\/+$/, '');
