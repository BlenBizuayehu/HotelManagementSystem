
import { API_BASE_URL } from '../config';

const API_URL = `${API_BASE_URL}/gemini`;

// The AI endpoints require a logged-in user, so send the access token when there is one.
const jsonHeaders = (): HeadersInit => {
  const token = localStorage.getItem('token');
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
};

export const generateWelcomeMessage = async (hotelName: string, date: string, specialEvents: string[]): Promise<string> => {
  try {
    const response = await fetch(`${API_URL}/welcome`, {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ hotelName, date, specialEvents }),
    });
    if (!response.ok) throw new Error('Network response was not ok');
    const data = await response.json();
    return data.text;
  } catch (error) {
    console.error("Error fetching welcome message from backend:", error);
    return `Welcome to ${hotelName}! We're thrilled to have you with us today, ${date}. Enjoy our world-class amenities and have a wonderful stay. Today's events include: ${specialEvents.join(', ')}.`;
  }
};


export const generateAdminInsight = async (prompt: string, contextData: object): Promise<string> => {
    try {
        const response = await fetch(`${API_URL}/insight`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({ prompt, contextData }),
        });
        if (!response.ok) {
             const err = await response.json();
             throw new Error(err.message || 'Failed to get insight');
        }
        const data = await response.json();
        return data.text;
    } catch (error) {
        console.error("Error fetching admin insight from backend:", error);
        return "The AI assistant is unavailable right now. It needs a Gemini API key configured on the server, and the server may still be waking up. Please try again in a moment.";
    }
}