import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')

export function AIChatPage() {
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)

  async function sendMessage(e) {
    e.preventDefault()

    const text = message.trim()
    if (!text || loading) return

    const token = sessionStorage.getItem('pulseworks_token')

    if (!token) {
      navigate('/login')
      return
    }

    setMessages(prev => [...prev, { role: 'user', text }])
    setMessage('')
    setLoading(true)

    try {
      const response = await fetch(`${API}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to get AI response.')
      }

      setMessages(prev => [
        ...prev,
        { role: 'assistant', text: data.reply },
      ])
    } catch (error) {
      setMessages(prev => [
        ...prev,
        { role: 'assistant', text: `Error: ${error.message}` },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1>PulseWorks AI Assistant</h1>
          <p>Powered by Google Gemini</p>
        </div>
        <button style={styles.backButton} onClick={() => navigate('/employees')}>
          Employee Management
        </button>
      </div>

      <div style={styles.chatBox}>
        {messages.length === 0 && (
          <div style={styles.welcome}>
            <h2>Hello! I'm PulseWorks AI 👋</h2>
            <p>Ask me about HR, employee management, or workplace productivity.</p>
          </div>
        )}

        {messages.map((item, index) => (
          <div
            key={index}
            style={{
              ...styles.message,
              alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
              background: item.role === 'user' ? '#5145ed' : '#eeeeF5',
              color: item.role === 'user' ? 'white' : '#222',
            }}
          >
            {item.text}
          </div>
        ))}

        {loading && <p style={styles.loading}>Gemini is thinking...</p>}
      </div>

      <form onSubmit={sendMessage} style={styles.form}>
        <input
          style={styles.input}
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Ask PulseWorks AI something..."
          disabled={loading}
        />
        <button style={styles.sendButton} disabled={loading || !message.trim()}>
          {loading ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  )
}

const styles = {
  page: {
    maxWidth: '850px',
    margin: '30px auto',
    padding: '20px',
    fontFamily: 'Arial, sans-serif',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
    marginBottom: '20px',
  },
  backButton: {
    padding: '10px 15px',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  chatBox: {
    minHeight: '400px',
    maxHeight: '550px',
    overflowY: 'auto',
    background: '#fff',
    border: '1px solid #ddd',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  welcome: {
    textAlign: 'center',
    margin: 'auto',
    color: '#555',
  },
  message: {
    maxWidth: '75%',
    padding: '12px 16px',
    borderRadius: '12px',
    lineHeight: '1.5',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  loading: {
    color: '#666',
    fontStyle: 'italic',
  },
  form: {
    display: 'flex',
    gap: '10px',
    marginTop: '15px',
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: '14px',
    border: '1px solid #ccc',
    borderRadius: '8px',
    fontSize: '16px',
  },
  sendButton: {
    padding: '12px 22px',
    background: '#5145ed',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
  },
}