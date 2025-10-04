'use client';

// Weather Hero Card Component
// Refs: Blueprint §7.1.1 (Weather Hero Card), §7.6 (Design System - BLACK/CHARCOAL with blue accents)
//
// DESIGN: Apple Weather-inspired card with dynamic background gradients based on conditions
// - Live weather data displayed as card background
// - Personalized greeting with user name
// - Current time with automatic updates
// - Drill recommendation for today
//
// FUTURE ENHANCEMENTS (post-Clerk auth §11):
// - Replace "Collin" with user.name from Clerk profile
// - Replace Chapel Hill with user.location from database
// - Replace EST timezone with user.timezone from preferences
// - Replace random drill with algorithm based on weakest skills (§7.4, Appendix D)

import { useState, useEffect } from 'react';
import Link from 'next/link';
import type { Route } from 'next';

type WeatherData = {
  temp: number;
  feelsLike: number;
  condition: string;
  description: string;
  icon: string;
  humidity: number;
  windSpeed: number;
  location: string;
  timestamp: number;
};

type Drill = {
  id: string;
  name: string;
  description: string;
};

interface WeatherHeroCardProps {
  drills: Drill[];
}

export function WeatherHeroCard({ drills }: WeatherHeroCardProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Hardcoded user data - will be replaced with Clerk auth (§11)
  // TODO: Fetch from Clerk user profile after authentication
  const userName = 'Collin';
  
  // Hardcoded timezone - will be replaced with user preferences (§11)
  // TODO: Fetch from user.timezone in database after user settings page created
  const userTimezone = 'America/New_York'; // EST/EDT

  // Fetch weather data on mount and refresh every 10 minutes
  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const response = await fetch('/api/weather');
        if (!response.ok) {
          throw new Error('Failed to fetch weather');
        }
        const data = await response.json();
        setWeather(data);
        setError(null);
      } catch (err) {
        console.error('Weather fetch error:', err);
        setError('Unable to load weather');
      } finally {
        setLoading(false);
      }
    };

    fetchWeather();
    
    // Refresh weather every 10 minutes
    const weatherInterval = setInterval(fetchWeather, 10 * 60 * 1000);
    
    return () => clearInterval(weatherInterval);
  }, []);

  // Update current time every minute
  useEffect(() => {
    const timeInterval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60 * 1000); // Update every minute

    return () => clearInterval(timeInterval);
  }, []);

  // Get personalized greeting based on time of day
  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  // Get background gradient based on weather condition and time of day
  const getWeatherGradient = () => {
    if (!weather) return 'from-neutral-800 to-neutral-900'; // Loading state

    const hour = currentTime.getHours();
    const isNight = hour < 6 || hour >= 20;

    // Night gradients (8pm - 6am)
    if (isNight) {
      switch (weather.condition) {
        case 'Clear':
          return 'from-indigo-950 via-purple-950 to-neutral-900'; // Night sky
        case 'Clouds':
          return 'from-gray-900 via-neutral-900 to-neutral-950'; // Cloudy night
        case 'Rain':
        case 'Drizzle':
          return 'from-slate-900 via-gray-900 to-neutral-950'; // Rainy night
        default:
          return 'from-neutral-900 via-neutral-950 to-black'; // Default night
      }
    }

    // Day gradients
    switch (weather.condition) {
      case 'Clear':
        return 'from-blue-500 via-sky-400 to-blue-600'; // Clear sunny sky
      case 'Clouds':
        return 'from-gray-500 via-gray-600 to-gray-700'; // Overcast
      case 'Rain':
      case 'Drizzle':
        return 'from-slate-600 via-gray-700 to-slate-800'; // Rainy
      case 'Snow':
        return 'from-blue-300 via-slate-400 to-blue-400'; // Snowy
      case 'Thunderstorm':
        return 'from-gray-700 via-slate-800 to-gray-900'; // Stormy
      default:
        return 'from-blue-400 via-sky-500 to-blue-500'; // Default pleasant
    }
  };

  // Get recommended drill (random for now)
  // TODO (§7.4): Replace with algorithm based on:
  // - Weakest 2 skills from last 4 weeks (rolling median scores)
  // - Skills not practiced recently (recency weighting)
  // - Drill difficulty matching user handicap tier (§Appendix G)
  const getRecommendedDrill = () => {
    if (drills.length === 0) return null;
    
    // Filter to active drills only
    const activeDrills = drills.filter(d => d.id !== 'DRILL-000'); // Exclude free practice
    if (activeDrills.length === 0) return drills[0];
    
    // Random selection for MVP
    const randomIndex = Math.floor(Math.random() * activeDrills.length);
    return activeDrills[randomIndex];
  };

  const recommendedDrill = getRecommendedDrill();

  // Format time with user's timezone
  const formatTime = () => {
    return currentTime.toLocaleTimeString('en-US', {
      timeZone: userTimezone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  // Format date
  const formatDate = () => {
    return currentTime.toLocaleDateString('en-US', {
      timeZone: userTimezone,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-800 to-neutral-900 p-8 mb-6 shadow-2xl border border-neutral-700 h-64 flex items-center justify-center">
        <div className="text-white/50">Loading weather...</div>
      </div>
    );
  }

  return (
    <div 
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${getWeatherGradient()} p-8 mb-6 shadow-2xl transition-all duration-1000`}
    >
      {/* Background overlay for better text contrast */}
      <div className="absolute inset-0 bg-black/20" />

      {/* Content */}
      <div className="relative z-10 flex flex-col h-full min-h-[240px]">
        {/* Top Section: Greeting & Time */}
        <div className="flex-1">
          <h1 className="text-4xl font-bold text-white mb-2">
            {getGreeting()}, {userName}
          </h1>
          <p className="text-white/80 text-lg">
            {formatDate()}
          </p>
          <div className="text-6xl font-light text-white mt-4 mb-2">
            {formatTime()}
          </div>
        </div>

        {/* Bottom Section: Weather & Drill Recommendation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {/* Weather Info */}
          <div className="backdrop-blur-md bg-white/10 rounded-xl p-4 border border-white/20">
            {error ? (
              <div className="text-white/70 text-sm">Weather unavailable</div>
            ) : weather ? (
              <>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm text-white/70 mb-1">
                      {weather.location}
                    </div>
                    <div className="text-5xl font-light text-white">
                      {weather.temp}°
                    </div>
                    <div className="text-white/70 text-sm mt-1 capitalize">
                      {weather.description}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-4xl">
                      {getWeatherIcon(weather.condition)}
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 mt-3 text-xs text-white/60">
                  <span>Feels like {weather.feelsLike}°</span>
                  <span>•</span>
                  <span>{weather.humidity}% humidity</span>
                  <span>•</span>
                  <span>{weather.windSpeed} mph wind</span>
                </div>
              </>
            ) : null}
          </div>

          {/* Drill Recommendation */}
          <div className="backdrop-blur-md bg-white/10 rounded-xl p-4 border border-white/20">
            <div className="text-sm text-white/70 mb-2">Recommended Drill</div>
            {recommendedDrill ? (
              <>
                <div className="text-xl font-semibold text-white mb-2">
                  {recommendedDrill.name}
                </div>
                <div className="text-sm text-white/70 mb-3 line-clamp-2">
                  {recommendedDrill.description}
                </div>
                <Link
                  href={`/drills/${recommendedDrill.id}` as Route}
                  className="inline-flex items-center text-sm text-white font-medium hover:text-white/80 transition-colors"
                >
                  Start Training →
                </Link>
              </>
            ) : (
              <div className="text-white/60 text-sm">
                No drills available
              </div>
            )}
            <div className="text-xs text-white/40 mt-2">
              {/* TODO: Replace with smart recommendation algorithm (§7.4) */}
              Random selection • Algorithm coming soon
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Weather condition icon mapping
function getWeatherIcon(condition: string): string {
  switch (condition) {
    case 'Clear':
      return '☀️';
    case 'Clouds':
      return '☁️';
    case 'Rain':
      return '🌧️';
    case 'Drizzle':
      return '🌦️';
    case 'Thunderstorm':
      return '⛈️';
    case 'Snow':
      return '❄️';
    case 'Mist':
    case 'Fog':
      return '🌫️';
    default:
      return '🌤️';
  }
}

