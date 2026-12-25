"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default function PhotoPicker({ name, url, hasPhoto }: {
  name: string; url?: string | null; hasPhoto: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const src = remove ? null : preview || url;
  return (
    <>
      <Avatar size="lg">
        {src && <AvatarImage src={src} alt={name} />}
        <AvatarFallback>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
      </Avatar>
      <input ref={input} type="file" name="avatar" hidden aria-label="Profile photo"
        accept="image/jpeg,image/png,image/webp" onChange={event => {
          const file = event.target.files?.[0];
          setPreview("");
          setError("");
          if (!file) return;
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5242880 || !file.size) {
            event.target.value = "";
            setError("Choose a JPEG, PNG or WebP image up to 5 MB.");
            return;
          }
          setRemove(false);
          setPreview(URL.createObjectURL(file));
        }} />
      {remove && <input type="hidden" name="remove_avatar" value="on" />}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => input.current?.click()}>
          {src ? "Change photo" : "Add photo"}
        </Button>
        {(preview || hasPhoto) && (
          <Button type="button" variant="ghost" onClick={() => {
            if (input.current) input.current.value = "";
            setPreview("");
            setRemove(!preview && !remove);
            setError("");
          }}>
            {preview ? "Cancel selection" : remove ? "Undo removal" : "Remove photo"}
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">JPEG, PNG or WebP · up to 5 MB. Tap Save changes to apply.</p>
    </>
  );
}
