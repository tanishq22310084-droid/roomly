"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { io } from "socket.io-client";
import { useParams } from "next/navigation";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "http://localhost:4000";

export default function ChatPage() {
  const { interestId } = useParams();
  const { getToken } = useAuth();

  const [messages, setMessages] = useState([]);
  const [listingTitle, setListingTitle] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);
  const [input, setInput] = useState("");
  const [connectionState, setConnectionState] = useState("connecting");
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let socket;

    async function init() {
      const res = await fetch(`/api/messages/${interestId}`);
      if (!res.ok) {
        if (!cancelled) {
          setError(await res.text());
          setConnectionState("error");
        }
        return;
      }
      const data = await res.json();
      if (cancelled) return;

      setMessages(data.messages || []);
      setListingTitle(data.listingTitle);
      setCurrentUserId(data.currentUserId);

      const token = await getToken();
      if (cancelled) return;

      socket = io(WS_URL, { auth: { token } });
      socketRef.current = socket;

      socket.on("connect", () => {
        if (cancelled) {
          socket.disconnect();
          return;
        }
        socket.emit("join_room", { interestId }, (ack) => {
          if (cancelled) return;
          if (ack?.ok) {
            setConnectionState("connected");
            setError("");
          } else {
            setError(ack?.error || "Could not join chat");
            setConnectionState("error");
          }
        });
      });

      socket.on("new_message", (message) => {
        if (cancelled) return;
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      });

      socket.on("connect_error", () => {
        if (cancelled) return;
        setConnectionState("error");
        setError("Could not reach the chat server. Is the WebSocket server running on port 4000?");
      });
    }

    init();
    return () => {
      cancelled = true;
      socket?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interestId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || !socketRef.current) return;
    socketRef.current.emit("send_message", { interestId, body: input }, (ack) => {
      if (!ack?.ok) setError(ack?.error || "Failed to send");
    });
    setInput("");
  }

  return (
    <main className="chat">
      <div className="chat-header">
        <p className="muted-xs">chat about</p>
        <h1 className="title-md">{listingTitle || "…"}</h1>
        <p className="chat-status">
          {connectionState === "connected" && <span className="text-moss">● live</span>}
          {connectionState === "connecting" && <span className="text-brass">● connecting…</span>}
          {connectionState === "error" && <span className="text-clay">● {error}</span>}
        </p>
      </div>

      <div className="chat-body">
        {messages.map((m) => (
          <div
            key={m.id}
            className={m.sender_id === currentUserId ? "bubble bubble--mine" : "bubble bubble--theirs"}
          >
            {m.body}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={sendMessage} className="chat-form">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message…"
          disabled={connectionState !== "connected"}
          className="input"
        />
        <button type="submit" disabled={connectionState !== "connected"} className="btn btn-primary">
          Send
        </button>
      </form>
    </main>
  );
}
