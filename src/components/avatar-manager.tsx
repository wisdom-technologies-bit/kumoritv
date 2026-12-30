"use client";

import Image from "next/image";
import { useRef, useState } from "react";

type AvatarManagerProps = {
  initialImage: string | null;
  initial: string;
  displayName: string;
};

export default function AvatarManager({ initialImage, initial, displayName }: AvatarManagerProps) {
  const [image, setImage] = useState(initialImage);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file?: File) {
    if (!file) return;
    setMessage("");
    setBusy(true);
    try {
      const body = new FormData();
      body.set("avatar", file);
      const response = await fetch("/api/profile/avatar", { method: "PATCH", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Avatar upload failed.");
      setImage(result.image);
      setMessage("Your profile picture has been updated.");
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Avatar upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile/avatar", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not remove avatar.");
      setImage(null);
      setMessage("Your profile picture has been removed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove avatar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="avatar-manager">
      <div className="profile-avatar" aria-label="Profile picture preview">
        {image
          ? <Image src={image} alt={`${displayName} profile avatar`} width={112} height={112} unoptimized />
          : <span>{initial}</span>}
      </div>
      <div className="avatar-manager-controls">
        <p className="eyebrow">PROFILE PHOTO</p>
        <h2>Make it yours</h2>
        <p className="settings-help">Upload a square or portrait image. JPEG, PNG, WebP and GIF are supported, up to 256 KB.</p>
        <div className="profile-actions">
          <button className="btn primary" type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? "Please wait…" : image ? "Change photo" : "Upload photo"}
          </button>
          {image && <button className="btn" type="button" disabled={busy} onClick={removeAvatar}>Remove photo</button>}
        </div>
        <input
          ref={inputRef}
          className="avatar-file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label="Choose profile picture"
          disabled={busy}
          onChange={(event) => upload(event.target.files?.[0])}
        />
        {message && <p className="avatar-feedback" role="status">{message}</p>}
      </div>
    </div>
  );
}
