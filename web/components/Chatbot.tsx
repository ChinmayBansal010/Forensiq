import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sphere, MeshDistortMaterial } from '@react-three/drei';
import { MessageCircle, X, Send, Sparkles, Minimize2, Maximize2 } from 'lucide-react';
import TextareaAutosize from 'react-textarea-autosize';
import * as THREE from 'three';
import { generateContextualResponse } from './forensiqKnowledge';

// Animated 3D Avatar - Morphing Sphere with Particles
const AnimatedAvatar = ({ isTyping }: { isTyping: boolean }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.2;
      meshRef.current.rotation.y += 0.01;
      meshRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.1;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y += 0.002;
    }
  });

  // Particle system
  const particleCount = 100;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 3;
  }

  return (
    <group>
      {/* Main Avatar Sphere */}
      <Sphere ref={meshRef} args={[1, 64, 64]} scale={isTyping ? 1.1 : 1}>
        <MeshDistortMaterial
          color={isTyping ? "#60a5fa" : "#3b82f6"}
          attach="material"
          distort={isTyping ? 0.6 : 0.4}
          speed={isTyping ? 3 : 2}
          roughness={0.2}
          metalness={0.8}
        />
      </Sphere>

      {/* Particle Cloud */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particleCount}
            array={positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.02}
          color="#60a5fa"
          transparent
          opacity={0.6}
          sizeAttenuation
        />
      </points>

      {/* Ambient Glow */}
      <Sphere args={[1.3, 32, 32]} scale={isTyping ? 1.15 : 1}>
        <meshBasicMaterial
          color="#3b82f6"
          transparent
          opacity={0.1}
          side={THREE.BackSide}
        />
      </Sphere>
    </group>
  );
};

// Chat Message Type
interface ChatMessage {
  id: number;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

const Chatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      text: "Hey there! 👋 I'm ForensiQ Assistant, your AI guide for 3D reconstruction! Ask me about scene visualization, object tracking, or any feature you'd like to explore. Let's make something amazing together!",
      isUser: false,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [conversationHistory, setConversationHistory] = useState<Array<{role: string, content: string}>>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Update unread count when closed
  useEffect(() => {
    if (!isOpen && messages.length > 0 && !messages[messages.length - 1].isUser) {
      setUnreadCount((prev) => prev + 1);
    }
  }, [messages, isOpen]);

  // Clear unread when opened
  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // AI-Powered Response using Claude API with ForensiQ context
  const getAIResponse = async (userMessage: string): Promise<string> => {
    try {
      // First try rule-based for instant responses on common questions
      const quickResponse = generateContextualResponse(userMessage, conversationHistory.map(m => m.content));
      
      // For simple queries, return immediately
      if (userMessage.toLowerCase().match(/^(hi|hello|hey|thanks|bye)(\s|!|\?|\.)*$/i)) {
        return quickResponse;
      }

      // For complex queries, use AI with enhanced context
      const systemPrompt = `You are ForensiQ AI Assistant, an expert chatbot for the ForensiQ platform - a forensic-grade 3D reconstruction system.

PLATFORM OVERVIEW:
ForensiQ transforms videos into detailed 3D scenes with millimeter precision using COLMAP reconstruction and YOLOv8 object detection.

KEY FEATURES:
1. Video Upload & Processing (2-10 min pipeline with 7 stages)
2. 3D Scene Reconstruction (COLMAP-based, sparse & dense point clouds)
3. Object Detection & Tracking (YOLOv8, multi-class detection)
4. Trajectory Visualization (3D paths showing object movement)
5. Timeline Events (automatic detection of enter/exit/movement)
6. Camera Pose Analysis (frustums showing recording positions)
7. Interactive 3D Viewer (rotate, pan, zoom with WebGL/Three.js)

USER WORKFLOW:
Step 1: Upload video on Dashboard → 
Step 2: Wait for 7-stage processing (Upload, Feature Extraction, Feature Matching, 3D Reconstruction, Dense Reconstruction, Object Detection, Tracking) → 
Step 3: View results in interactive 3D viewer with trajectories, events, and camera poses

INTERFACE COMPONENTS:
- Navbar: Logo navigation, Features/About/Contact links, Login/Dashboard access
- Dashboard: Upload videos, view projects, monitor processing
- Processing View: Real-time progress bar, stage timeline, activity logs
- 3D Viewer: Scene visualization, trajectory paths, camera frustums
- Info Panel: Selected trajectory details (position, confidence, uncertainty)
- Timeline Slider: Playback controls, frame scrubbing, event markers
- Event List: Timeline events (color-coded: green=enter, red=exit, blue=move)

VIEWER CONTROLS:
- Left Click + Drag: Rotate scene
- Right Click + Drag: Pan camera
- Scroll Wheel: Zoom in/out
- Click Trajectory: View details in Info Panel
- Timeline: Scrub through frames, play/pause

TECHNICAL SPECS:
- Reconstruction: COLMAP (structure-from-motion, bundle adjustment)
- Detection: YOLOv8 (COCO dataset, real-time)
- Frontend: React + Three.js + TypeScript + Framer Motion
- Backend: Python + FastAPI + Firebase
- Accuracy: Millimeter-level precision with uncertainty measurements

TIPS FOR USERS:
- Upload: Start with 1-2 min videos, good lighting, stable camera
- Quality: High resolution (1080p+), textured environments work best  
- Navigation: Click ForensiQ logo anytime to return home
- Analysis: Use timeline events to find key moments quickly

Be conversational, enthusiastic, and helpful. Use emojis moderately. Keep responses concise (3-5 sentences) unless explaining complex topics. If unsure, offer to help with specific features or direct to contact form.

Current conversation context: User is exploring ForensiQ and may be on any page (home, dashboard, viewer, etc).`;

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 400,
          system: systemPrompt,
          messages: [
            ...conversationHistory.slice(-6), // Keep last 3 exchanges for context
            { role: 'user', content: userMessage }
          ],
        }),
      });

      if (!response.ok) {
        throw new Error('AI service unavailable');
      }

      const data = await response.json();
      const aiReply = data.content[0].text;

      // Update conversation history
      setConversationHistory(prev => [
        ...prev.slice(-6), // Keep manageable history
        { role: 'user', content: userMessage },
        { role: 'assistant', content: aiReply }
      ]);

      return aiReply;
    } catch (error) {
      console.error('AI Error:', error);
      // Fallback to comprehensive rule-based knowledge
      return generateContextualResponse(userMessage, conversationHistory.map(m => m.content));
    }
  };


  const handleSend = async () => {
    if (!input.trim()) return;

    const newMessage: ChatMessage = {
      id: Date.now(),
      text: input,
      isUser: true,
      timestamp: new Date(),
    };
    setMessages([...messages, newMessage]);
    const userInput = input;
    setInput('');
    setIsTyping(true);

    try {
      // Try AI response first
      const aiReply = await getAIResponse(userInput);
      
      setTimeout(() => {
        const botReply: ChatMessage = {
          id: Date.now() + 1,
          text: aiReply,
          isUser: false,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, botReply]);
        setIsTyping(false);
      }, 500);
    } catch (error) {
      // Fallback response using knowledge base
      setTimeout(() => {
        const fallbackReply: ChatMessage = {
          id: Date.now() + 1,
          text: generateContextualResponse(userInput, conversationHistory.map(m => m.content)),
          isUser: false,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, fallbackReply]);
        setIsTyping(false);
      }, 500);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Quick action suggestions
  const quickActions = [
    { text: "📤 How do I upload?", query: "How do I upload a video?" },
    { text: "🎯 What are trajectories?", query: "What are object trajectories?" },
    { text: "🌟 Show me features", query: "What features does ForensiQ have?" },
    { text: "💡 Quick guide", query: "Give me a quick guide to using ForensiQ" },
  ];

  const handleQuickAction = (query: string) => {
    setInput(query);
    setTimeout(() => handleSend(), 100);
  };

  return (
    <div className="forensiq-chatbot-container">
      {/* Floating Button with Badge */}
      <motion.button
        className="forensiq-chatbot-button"
        whileHover={{ scale: 1.1, rotate: 5 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open chatbot"
      >
        <MessageCircle size={28} />
        {unreadCount > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="forensiq-chatbot-badge"
          >
            {unreadCount}
          </motion.span>
        )}
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={`forensiq-chatbot-window ${isMinimized ? 'minimized' : ''}`}
          >
            {/* Header with 3D Avatar */}
            <div className="forensiq-chatbot-header">
              <div className="forensiq-chatbot-header-content">
                <motion.div
                  className="forensiq-chatbot-avatar-container"
                  whileHover={{ scale: 1.1 }}
                  animate={{ boxShadow: isTyping ? '0 0 20px rgba(59, 130, 246, 0.6)' : '0 0 10px rgba(59, 130, 246, 0.3)' }}
                >
                  <Canvas camera={{ position: [0, 0, 3.5], fov: 50 }}>
                    <ambientLight intensity={0.5} />
                    <directionalLight position={[5, 5, 5]} intensity={1} />
                    <pointLight position={[-5, -5, -5]} intensity={0.5} color="#60a5fa" />
                    <AnimatedAvatar isTyping={isTyping} />
                    <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.5} />
                  </Canvas>
                </motion.div>
                <div>
                  <span className="forensiq-chatbot-title">
                    ForensiQ AI
                    <Sparkles size={14} className="forensiq-chatbot-sparkle" />
                  </span>
                  <span className="forensiq-chatbot-status">
                    {isTyping ? 'Typing...' : 'Online • AI Powered'}
                  </span>
                </div>
              </div>
              <div className="forensiq-chatbot-controls">
                <button
                  onClick={() => setIsMinimized(!isMinimized)}
                  className="forensiq-chatbot-control-btn"
                  title={isMinimized ? 'Maximize' : 'Minimize'}
                >
                  {isMinimized ? <Maximize2 size={18} /> : <Minimize2 size={18} />}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="forensiq-chatbot-control-btn"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Messages */}
                <div className="forensiq-chatbot-messages">
                  {messages.map((msg, index) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`forensiq-chatbot-message-wrapper ${msg.isUser ? 'user' : 'bot'}`}
                    >
                      <div className={`forensiq-chatbot-message ${msg.isUser ? 'user' : 'bot'}`}>
                        <p className="forensiq-chatbot-message-text">{msg.text}</p>
                        <span className="forensiq-chatbot-message-time">
                          {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </motion.div>
                  ))}

                  {isTyping && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="forensiq-chatbot-message-wrapper bot"
                    >
                      <div className="forensiq-chatbot-typing">
                        <motion.div
                          className="forensiq-chatbot-typing-dot"
                          animate={{ y: [0, -8, 0] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                        />
                        <motion.div
                          className="forensiq-chatbot-typing-dot"
                          animate={{ y: [0, -8, 0] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                        />
                        <motion.div
                          className="forensiq-chatbot-typing-dot"
                          animate={{ y: [0, -8, 0] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* Quick Actions */}
                  {messages.length === 1 && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.5 }}
                      className="forensiq-chatbot-quick-actions"
                    >
                      {quickActions.map((action, i) => (
                        <motion.button
                          key={i}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleQuickAction(action.query)}
                          className="forensiq-chatbot-quick-action"
                        >
                          {action.text}
                        </motion.button>
                      ))}
                    </motion.div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="forensiq-chatbot-input-container">
                  <div className="forensiq-chatbot-input-wrapper">
                    <TextareaAutosize
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Ask me anything about ForensiQ..."
                      className="forensiq-chatbot-textarea"
                      maxRows={4}
                      minRows={1}
                    />
                    <motion.button
                      onClick={handleSend}
                      disabled={!input.trim() || isTyping}
                      whileHover={{ scale: input.trim() && !isTyping ? 1.05 : 1 }}
                      whileTap={{ scale: input.trim() && !isTyping ? 0.95 : 1 }}
                      className={`forensiq-chatbot-send-btn ${input.trim() && !isTyping ? 'active' : ''}`}
                    >
                      <Send size={20} />
                    </motion.button>
                  </div>
                  <p className="forensiq-chatbot-hint">
                    Press <kbd className="forensiq-chatbot-kbd">Enter</kbd> to send • Powered by Claude AI
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Styles */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&family=Inter:wght@400;500;600&display=swap');
        
        .forensiq-chatbot-container {
          position: fixed;
          bottom: 0;
          right: 0;
          z-index: 9999;
          pointer-events: none;
        }

        .forensiq-chatbot-container * {
          pointer-events: auto;
        }

        .forensiq-chatbot-button {
          position: fixed;
          bottom: 24px;
          right: 24px;
          background: linear-gradient(135deg, #3b82f6 0%, #2563eb 50%, #7c3aed 100%);
          color: white;
          padding: 16px;
          border-radius: 9999px;
          border: none;
          cursor: pointer;
          box-shadow: 0 8px 32px rgba(59, 130, 246, 0.4), 0 0 0 0 rgba(59, 130, 246, 0.4);
          animation: pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          z-index: 9999;
          transition: all 0.3s ease;
        }

        .forensiq-chatbot-button:hover {
          box-shadow: 0 12px 48px rgba(59, 130, 246, 0.6);
        }

        .forensiq-chatbot-badge {
          position: absolute;
          top: -4px;
          right: -4px;
          background: #ef4444;
          color: white;
          font-size: 0.75rem;
          font-weight: bold;
          border-radius: 9999px;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .forensiq-chatbot-window {
          position: fixed;
          bottom: 100px;
          right: 24px;
          width: 380px;
          max-height: calc(100vh - 140px);
          height: 520px;
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.98) 0%, rgba(30, 41, 59, 0.98) 100%);
          border: 1px solid rgba(71, 85, 105, 0.5);
          border-radius: 16px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5), 0 0 100px rgba(59, 130, 246, 0.1);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          backdrop-filter: blur(20px);
          z-index: 9998;
        }

        .forensiq-chatbot-window.minimized {
          height: 64px;
          max-height: 64px;
        }

        .forensiq-chatbot-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          background: linear-gradient(90deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 50%, rgba(59, 130, 246, 0.2) 100%);
          border-bottom: 1px solid rgba(71, 85, 105, 0.5);
          backdrop-filter: blur(20px);
        }

        .forensiq-chatbot-header-content {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .forensiq-chatbot-avatar-container {
          width: 44px;
          height: 44px;
          border-radius: 9999px;
          overflow: hidden;
          background: #0f172a;
          border: 2px solid rgba(59, 130, 246, 0.3);
          transition: all 0.3s ease;
          flex-shrink: 0;
        }

        .forensiq-chatbot-title {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          color: white;
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.9rem;
          line-height: 1.2;
        }

        .forensiq-chatbot-sparkle {
          color: #60a5fa;
          flex-shrink: 0;
        }

        .forensiq-chatbot-status {
          font-size: 0.7rem;
          color: #94a3b8;
          display: block;
          line-height: 1.2;
          margin-top: 2px;
        }

        .forensiq-chatbot-controls {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .forensiq-chatbot-control-btn {
          background: transparent;
          border: none;
          color: #94a3b8;
          cursor: pointer;
          padding: 6px;
          border-radius: 8px;
          transition: all 0.2s ease;
        }

        .forensiq-chatbot-control-btn:hover {
          background: #1e293b;
          color: white;
        }

        .forensiq-chatbot-messages {
          flex: 1;
          padding: 12px;
          overflow-y: auto;
          background: rgba(15, 23, 42, 0.5);
        }

        .forensiq-chatbot-messages::-webkit-scrollbar {
          width: 6px;
        }
        
        .forensiq-chatbot-messages::-webkit-scrollbar-track {
          background: rgba(15, 23, 42, 0.5);
          border-radius: 3px;
        }
        
        .forensiq-chatbot-messages::-webkit-scrollbar-thumb {
          background: rgba(59, 130, 246, 0.3);
          border-radius: 3px;
        }
        
        .forensiq-chatbot-messages::-webkit-scrollbar-thumb:hover {
          background: rgba(59, 130, 246, 0.5);
        }

        .forensiq-chatbot-message-wrapper {
          display: flex;
          margin-bottom: 12px;
        }

        .forensiq-chatbot-message-wrapper.user {
          justify-content: flex-end;
        }

        .forensiq-chatbot-message-wrapper.bot {
          justify-content: flex-start;
        }

        .forensiq-chatbot-message {
          max-width: 85%;
          padding: 12px;
          border-radius: 16px;
          font-family: 'Inter', sans-serif;
        }

        .forensiq-chatbot-message.user {
          background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
          color: white;
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
        }

        .forensiq-chatbot-message.bot {
          background: rgba(30, 41, 59, 0.8);
          color: #f1f5f9;
          border: 1px solid rgba(71, 85, 105, 0.5);
          backdrop-filter: blur(8px);
        }

        .forensiq-chatbot-message-text {
          font-size: 0.875rem;
          line-height: 1.6;
          margin: 0 0 4px 0;
        }

        .forensiq-chatbot-message-time {
          font-size: 0.75rem;
          opacity: 0.6;
          display: block;
          margin-top: 4px;
        }

        .forensiq-chatbot-typing {
          background: rgba(30, 41, 59, 0.8);
          border: 1px solid rgba(71, 85, 105, 0.5);
          padding: 16px;
          border-radius: 16px;
          display: flex;
          gap: 8px;
          backdrop-filter: blur(8px);
        }

        .forensiq-chatbot-typing-dot {
          width: 8px;
          height: 8px;
          background: #60a5fa;
          border-radius: 9999px;
        }

        .forensiq-chatbot-quick-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 12px;
        }

        .forensiq-chatbot-quick-action {
          font-size: 0.75rem;
          padding: 8px 12px;
          background: rgba(30, 41, 59, 0.5);
          color: #cbd5e1;
          border: 1px solid rgba(71, 85, 105, 0.5);
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .forensiq-chatbot-quick-action:hover {
          background: rgba(30, 41, 59, 0.8);
          color: white;
          border-color: rgba(59, 130, 246, 0.5);
        }

        .forensiq-chatbot-input-container {
          padding: 12px 16px;
          background: rgba(15, 23, 42, 0.8);
          border-top: 1px solid rgba(71, 85, 105, 0.5);
          backdrop-filter: blur(20px);
        }

        .forensiq-chatbot-input-wrapper {
          display: flex;
          align-items: flex-end;
          gap: 8px;
        }

        .forensiq-chatbot-textarea {
          flex: 1;
          background: rgba(30, 41, 59, 0.5);
          color: white;
          padding: 12px 16px;
          border-radius: 12px;
          border: 1px solid rgba(71, 85, 105, 0.5);
          resize: none;
          font-family: 'Inter', sans-serif;
          font-size: 0.875rem;
          outline: none;
          transition: all 0.2s ease;
        }

        .forensiq-chatbot-textarea::placeholder {
          color: #64748b;
        }

        .forensiq-chatbot-textarea:focus {
          border-color: rgba(59, 130, 246, 0.5);
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .forensiq-chatbot-send-btn {
          padding: 12px;
          border-radius: 12px;
          border: none;
          cursor: pointer;
          transition: all 0.2s ease;
          background: #1e293b;
          color: #64748b;
        }

        .forensiq-chatbot-send-btn.active {
          background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
          color: white;
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
          cursor: pointer;
        }

        .forensiq-chatbot-send-btn.active:hover {
          box-shadow: 0 6px 16px rgba(59, 130, 246, 0.5);
        }

        .forensiq-chatbot-send-btn:disabled {
          cursor: not-allowed;
          opacity: 0.5;
        }

        .forensiq-chatbot-hint {
          font-size: 0.7rem;
          color: #64748b;
          margin-top: 6px;
          text-align: center;
        }

        .forensiq-chatbot-kbd {
          font-family: 'Space Grotesk', monospace;
          font-size: 0.7rem;
          padding: 2px 6px;
          background: #1e293b;
          border-radius: 4px;
          border: 1px solid #334155;
        }

        @keyframes pulse-ring {
          0% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7);
          }
          70% {
            box-shadow: 0 0 0 20px rgba(59, 130, 246, 0);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0);
          }
        }

        @media (max-width: 640px) {
          .forensiq-chatbot-button {
            bottom: 16px;
            right: 16px;
            padding: 14px;
          }

          .forensiq-chatbot-window {
            right: 16px;
            bottom: 84px;
            width: calc(100vw - 32px);
            max-width: 380px;
            height: 480px;
            max-height: calc(100vh - 120px);
          }
        }

        @media (max-height: 700px) {
          .forensiq-chatbot-window {
            height: 420px;
            max-height: calc(100vh - 140px);
          }
        }
      `}</style>
    </div>
  );
};

export default Chatbot;