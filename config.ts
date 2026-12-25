// Backend API address.
// - VITE_API_BASE_URL (set in Vercel or .env.local) always wins, e.g. https://your-backend.onrender.com/api
// - Production builds without it use the portfolio deployment on Render, so a missing variable
//   can never ship a bundle that points at localhost (which is what broke the earlier deployment).
// - Local development falls back to the local backend.
const env = (import.meta as any).env || {};
const configured = env.VITE_API_BASE_URL as string | undefined;
const PRODUCTION_API = 'https://hotelmanagementsystem-1-1ozu.onrender.com/api';
const DEVELOPMENT_API = 'http://127.0.0.1:5000/api';

export const API_BASE_URL: string = (configured || (env.PROD ? PRODUCTION_API : DEVELOPMENT_API)).replace(/\/+$/, '');
