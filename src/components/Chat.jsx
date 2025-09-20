import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import { classifyPrompt, getAIResponse, convertToSearchQuery, runGoogleSearch } from '../lib/api';

const STORAGE_KEY = 'orbit_chat_history_v1';

function useLocalChat() {
  const [messages, setMessages] = useState(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      return s ? JSON.parse(s) : [];
    } catch (e) { return []; }
  });
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);
  return { messages, setMessages };
}

export default function Chat() {
  const { messages, setMessages } = useLocalChat();
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const bottomRef = useRef();

  const classifyMut = useMutation(({ prompt }) => classifyPrompt(prompt));

  async function handleSend(e) {
    e?.preventDefault();
    if (!input.trim()) return;
    const userMessage = { id: Date.now(), role: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const classification = await classifyPrompt(userMessage.text);

      if (classification.decision === 0) {
        const ai = await getAIResponse(userMessage.text);
        setMessages(prev => [...prev, { id: Date.now()+1, role: 'assistant', type: 'ai', text: ai.content }]);
      } else if (classification.decision === 1) {
        const _q = await convertToSearchQuery(userMessage.text);
        const search = await runGoogleSearch(_q.search_query);
        setMessages(prev => [...prev, { id: Date.now()+2, role: 'assistant', type: 'search', query: _q.search_query, results: search }]);
      } else if (classification.decision === 2) {
        const [aiPromise, queryPromise] = [getAIResponse(userMessage.text), convertToSearchQuery(userMessage.text)];
        const [ai, qRes] = await Promise.all([aiPromise, queryPromise]);
        const search = await runGoogleSearch(qRes.search_query);
        setMessages(prev => [...prev,
          { id: Date.now()+3, role: 'assistant', type: 'ai', text: ai.content },
          { id: Date.now()+4, role: 'assistant', type: 'search', query: qRes.search_query, results: search }
        ]);
      } else {
        setMessages(prev => [...prev, { id: Date.now()+5, role: 'assistant', type: 'error', text: 'Invalid decision from classifier' }]);
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { id: Date.now()+6, role: 'assistant', type: 'error', text: 'Network or API error: ' + err.message }]);
    } finally {
      setIsLoading(false);
    }

    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  }

  function handleClear() {
    localStorage.removeItem(STORAGE_KEY);
    setMessages([]);
  }

  function copyQuery(q, messageId) {
    navigator.clipboard?.writeText(q).then(() => {
      console.log('Query copied to clipboard');
      setCopiedMessageId(messageId);
      // Reset the feedback after 2 seconds
      setTimeout(() => setCopiedMessageId(null), 2000);
    }).catch(() => {
      console.error('Failed to copy query');
    });
  }

  function copyResponse(text, messageId) {
    navigator.clipboard?.writeText(text).then(() => {
      console.log('Response copied to clipboard');
      setCopiedMessageId(messageId);
      // Reset the feedback after 2 seconds
      setTimeout(() => setCopiedMessageId(null), 2000);
    }).catch(() => {
      console.error('Failed to copy response');
    });
  }

  return (
    <div className="flex flex-col h-full pb-32">
      <div className="flex-1 overflow-auto py-6 space-y-6">
        {messages.map(m => (
          <div key={m.id} className={m.role === 'user' ? 'text-right' : 'text-left'}>
            {m.role === 'user' ? (
              <div className="inline-block text-white px-4 py-3 rounded-2xl max-w-[70%]" style={{backgroundColor: '#2e2d2d'}}>{m.text}</div>
            ) : m.type === 'ai' ? (
              <div className="inline-block text-white px-4 py-3 rounded-2xl max-w-[80%] relative group" style={{backgroundColor: '#2e2d2d'}}>
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="mb-2 last:mb-0 ml-4 list-disc">{children}</ul>,
                      ol: ({ children }) => <ol className="mb-2 last:mb-0 ml-4 list-decimal">{children}</ol>,
                      li: ({ children }) => <li className="mb-1">{children}</li>,
                      strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                      em: ({ children }) => <em className="italic">{children}</em>,
                      code: ({ children }) => <code className="bg-gray-700 px-1 py-0.5 rounded text-sm">{children}</code>,
                      pre: ({ children }) => <pre className="bg-gray-700 p-2 rounded overflow-x-auto mb-2">{children}</pre>,
                      h1: ({ children }) => <h1 className="text-lg font-bold mb-2">{children}</h1>,
                      h2: ({ children }) => <h2 className="text-base font-bold mb-2">{children}</h2>,
                      h3: ({ children }) => <h3 className="text-sm font-bold mb-1">{children}</h3>,
                    }}
                  >
                    {m.text}
                  </ReactMarkdown>
                </div>
                <button 
                  onClick={() => copyResponse(m.text, m.id)} 
                  className={`absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-all duration-200 ${
                    copiedMessageId === m.id 
                      ? 'text-green-400 scale-110' 
                      : 'text-gray-400 hover:text-white hover:scale-105'
                  }`}
                  title={copiedMessageId === m.id ? "Copied!" : "Copy response"}
                >
                  {copiedMessageId === m.id ? '✓' : '📋'}
                </button>
              </div>
            ) : m.type === 'search' ? (
              <div className="inline-block text-white p-4 rounded-2xl border max-w-[95%] relative group" style={{backgroundColor: '#2e2d2d', borderColor: '#2e2d2d'}}>
                <div className="text-sm text-gray-300 flex items-center justify-between gap-2">
                  <span>Search results for: <strong className="text-white">{m.query}</strong></span>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => copyQuery(m.query, m.id)} 
                      className={`text-xs px-2 py-1 rounded transition-all duration-200 ${
                        copiedMessageId === m.id 
                          ? 'text-green-400 bg-green-900 scale-105' 
                          : 'text-white hover:bg-gray-600'
                      }`}
                      style={{backgroundColor: copiedMessageId === m.id ? '#1f2937' : '#2e2d2d'}}
                      onMouseEnter={(e) => {
                        if (copiedMessageId !== m.id) e.target.style.backgroundColor = '#3a3939';
                      }}
                      onMouseLeave={(e) => {
                        if (copiedMessageId !== m.id) e.target.style.backgroundColor = '#2e2d2d';
                      }}
                    >
                      {copiedMessageId === m.id ? '✓ Copied!' : 'Copy query'}
                    </button>
                    <button 
                      onClick={() => copyResponse(`Search results for: ${m.query}\n\n${m.results?.map(r => `${r.title}\n${r.snippet}\n${r.link}`).join('\n\n') || 'No results'}`, m.id)} 
                      className={`opacity-0 group-hover:opacity-100 transition-all duration-200 ${
                        copiedMessageId === m.id 
                          ? 'text-green-400 scale-110' 
                          : 'text-gray-400 hover:text-white hover:scale-105'
                      }`}
                      title={copiedMessageId === m.id ? "Copied!" : "Copy search results"}
                    >
                      {copiedMessageId === m.id ? '✓' : '📋'}
                    </button>
                  </div>
                </div>
                <ul className="mt-2 space-y-2">
                  {m.results?.length ? m.results.map((r, i) => (
                    <li key={i} className="text-left">
                      <a className="font-medium text-white hover:text-gray-300" href={r.link} target="_blank" rel="noreferrer">{r.title}</a>
                      <div className="text-sm text-gray-300">{r.snippet}</div>
                      <div className="text-xs text-blue-500 hover:text-blue-400 cursor-pointer">{r.link}</div>
                    </li>
                  )) : (
                    <li className="text-sm text-gray-300">No results</li>
                  )}
                </ul>
              </div>
            ) : (
              <div className="inline-block bg-red-800 text-white px-4 py-3 rounded-2xl">{m.text}</div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="text-left mb-6">
            <div className="inline-block text-white px-4 py-3 rounded-2xl max-w-[80%] animate-pulse" style={{backgroundColor: '#2e2d2d'}}>
              <div className="flex items-center gap-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                  <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                </div>
                <span>Thinking...</span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="fixed max-w-4xl mx-auto w-full bottom-0 left-0 right-0 py-4 flex items-center gap-3 px-6" style={{backgroundColor: 'rgb(61, 60, 60)', borderTop: '1px solid #2e2d2d'}}>
        <input 
          value={input} 
          onChange={e => setInput(e.target.value)} 
          placeholder="Ask Orbit..." 
          className="flex-1 px-4 py-3 rounded-lg text-white placeholder-gray-400 focus:outline-none" 
          style={{backgroundColor: '#2e2d2d', border: '1px solid #2e2d2d'}}
          onFocus={(e) => e.target.style.borderColor = '#3a3939'}
          onBlur={(e) => e.target.style.borderColor = '#2e2d2d'}
        />
        <button type="submit" className="px-6 py-3 bg-white text-black rounded-lg hover:bg-gray-200 transition-colors">Send</button>
      </form>
    </div>
  );
}

