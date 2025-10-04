// Weather API Proxy Route
// Refs: Blueprint §7.1.1 (Weather Hero Card), §4 (API Architecture)
// 
// PURPOSE: Fetch weather data from Open-Meteo API (free, no API key required)
// 
// FUTURE ENHANCEMENTS (§11 Auth):
// - Replace hardcoded Chapel Hill location with user.location from database
// - Support metric/imperial units based on user preferences
// - Cache weather data per location to reduce server load

import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Hardcoded location: Chapel Hill, NC
    // TODO: After Clerk auth (§11), fetch from user.location in database
    // Example: const { lat, lon } = await prisma.user.findUnique({ where: { id: userId }, select: { lat: true, lon: true } })
    const lat = 35.9132;  // Chapel Hill latitude
    const lon = -79.0558; // Chapel Hill longitude

    // Fetch current weather from Open-Meteo API
    // Free tier: No API key required, no rate limits for reasonable use
    // Docs: https://open-meteo.com/en/docs
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&hourly=temperature_2m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America/New_York`;
    
    const response = await fetch(url, {
      next: { revalidate: 600 } // Cache for 10 minutes
    });

    if (!response.ok) {
      console.error('Open-Meteo API error:', response.status, response.statusText);
      return NextResponse.json(
        { error: 'Failed to fetch weather data' },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Map WMO weather codes to conditions
    // Reference: https://open-meteo.com/en/docs
    const weatherCode = data.current.weather_code;
    const condition = getWeatherCondition(weatherCode);
    const description = getWeatherDescription(weatherCode);

    // Transform API response to our simplified format
    const weather = {
      temp: Math.round(data.current.temperature_2m),
      feelsLike: Math.round(data.current.temperature_2m), // Open-Meteo doesn't provide feels-like, use actual temp
      condition: condition, // Clear, Clouds, Rain, Snow, etc.
      description: description,
      humidity: Math.round(data.current.relative_humidity_2m),
      windSpeed: Math.round(data.current.wind_speed_10m),
      location: 'Chapel Hill', // Hardcoded for now
      timestamp: Date.now(),
    };

    return NextResponse.json(weather);

  } catch (error) {
    console.error('Weather API route error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Map WMO Weather codes to simplified conditions
// Reference: https://open-meteo.com/en/docs
function getWeatherCondition(code: number): string {
  if (code === 0) return 'Clear';
  if (code >= 1 && code <= 3) return 'Clouds';
  if (code >= 45 && code <= 48) return 'Fog';
  if (code >= 51 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain';
  if (code >= 85 && code <= 86) return 'Snow';
  if (code >= 95 && code <= 99) return 'Thunderstorm';
  return 'Clear';
}

function getWeatherDescription(code: number): string {
  const descriptions: Record<number, string> = {
    0: 'clear sky',
    1: 'mainly clear',
    2: 'partly cloudy',
    3: 'overcast',
    45: 'foggy',
    48: 'depositing rime fog',
    51: 'light drizzle',
    53: 'moderate drizzle',
    55: 'dense drizzle',
    61: 'slight rain',
    63: 'moderate rain',
    65: 'heavy rain',
    71: 'slight snow',
    73: 'moderate snow',
    75: 'heavy snow',
    80: 'slight rain showers',
    81: 'moderate rain showers',
    82: 'violent rain showers',
    85: 'slight snow showers',
    86: 'heavy snow showers',
    95: 'thunderstorm',
    96: 'thunderstorm with slight hail',
    99: 'thunderstorm with heavy hail',
  };
  return descriptions[code] || 'unknown';
}

