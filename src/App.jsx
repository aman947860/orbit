import React, { useEffect, useState } from 'react';
import Chat from './components/Chat';

export default function App() {
  // UI-level theme toggling could be added here
  return (
    <div className="min-h-screen flex flex-col" style={{backgroundColor: 'rgb(61, 60, 60)'}}>
      <div className="flex-1 flex flex-col">
        <div className="text-center py-12 px-6">
          {/* Main Logo/Title */}
          <div className="relative inline-block mb-6">
            <h1 className="text-7xl md:text-8xl font-black bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 bg-clip-text text-transparent mb-4 tracking-tight">
              ORBIT
            </h1>
            {/* Decorative underline */}
            <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-24 h-1 bg-gradient-to-r from-blue-400 to-purple-500 rounded-full"></div>
          </div>
          
          {/* Subtitle with better styling */}
          <div className="space-y-3">
            <p className="text-2xl md:text-3xl font-semibold text-white/90 tracking-wide">
              AI and Web Search Assistant
            </p>
            <p className="text-lg text-white/70 max-w-2xl mx-auto leading-relaxed">
              Powered by advanced AI and real-time web search to answer your questions and help you discover information
            </p>
          </div>
          
          {/* Feature badges */}
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            <span className="px-4 py-2 bg-blue-500/20 text-blue-300 rounded-full text-sm font-medium border border-blue-500/30">
              🤖 AI Powered
            </span>
            <span className="px-4 py-2 bg-purple-500/20 text-purple-300 rounded-full text-sm font-medium border border-purple-500/30">
              🔍 Web Search
            </span>
            <span className="px-4 py-2 bg-pink-500/20 text-pink-300 rounded-full text-sm font-medium border border-pink-500/30">
              ⚡ Real-time
            </span>
          </div>
        </div>
        <div className="flex-1 max-w-4xl mx-auto w-full px-6 pb-4">
          <Chat />
        </div>
      </div>
    </div>
  );
}
