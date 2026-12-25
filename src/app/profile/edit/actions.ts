"use server";

import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";

import { photoPath } from "@/utils/supabase/photos";

const PHONE_RE = /^\+?[0-9()\-.\s]{7,20}$/;

function back(error: string): never {
  redirect("/profile/edit?error=" + encodeURIComponent(error));
}

function settingsError(error: string): never {
  redirect("/settings?error=" + encodeURIComponent(error));
}

export async function savePreferences(formData: FormData) {
  const supabase = createClient(await cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.from("profiles").update({
    notify_match: formData.get("notify_match") != null,
    notify_message: formData.get("notify_message") != null,
    notify_reminder: formData.get("notify_reminder") != null,
  }).eq("id", user.id).select("id").single();
  if (error) settingsError("Couldn’t save notifications. Please try again.");
  redirect("/settings?message=Notifications%20saved.");
}

export async function deleteAccount(formData: FormData) {
  if (formData.get("confirmation") !== "DELETE") settingsError("Type DELETE to confirm.");
  const supabase = createClient(await cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Storage ownership can prevent Auth deletion. Include old formats and
  // interrupted uploads, even when the profile no longer points to them.
  const bucket = supabase.storage.from("avatars");
  for (;;) {
    const { data, error } = await bucket.list(user.id, { limit: 100 });
    if (error || !data) settingsError("Couldn’t check your photos. Please try again.");
    if (!data.length) break;
    const paths = data.map(file => {
      if (!file.id || file.name.includes("/") || file.name === ".." || file.name === ".") {
        settingsError("Couldn’t safely clear your photo folder. Contact support.");
      }
      return user.id + "/" + file.name;
    });
    const result = await bucket.remove(paths);
    if (result.error || result.data?.length !== paths.length) {
      settingsError("Couldn’t remove all your photos. Please try again.");
    }
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    console.error("Account deletion failed", error.code);
    settingsError("Account deletion failed. Photos may already be removed. Please retry or contact support.");
  }
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/login?message=Your%20account%20has%20been%20deleted.");
}

export async function updateProfile(formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone_number") ?? "").trim();
  const avatar = formData.get("avatar");

  if (!fullName) back("Name is required.");
  if (fullName.length > 80) back("Name is too long (max 80 characters).");
  if (phone && !PHONE_RE.test(phone)) back("Enter a valid phone number.");

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const updates: Record<string, string | boolean | null> = {
    full_name: fullName,
    phone_number: phone || null,
  };

  const remove = formData.get("remove_avatar") === "on";
  const upload = avatar instanceof File && avatar.size > 0;
  const bucket = supabase.storage.from("avatars");
  let originalPath: string | null = null;
  let previous: string | null = null;
  let uploaded: string | null = null;
  if (upload || remove) {
    const { data: current, error } = await supabase.from("profiles")
      .select("id, avatar_path, avatar_url").eq("id", user.id).single();
    if (error || !current) back("Couldn’t load your current photo. Try again.");
    originalPath = current.avatar_path;
    previous = photoPath(current);
    updates.avatar_url = null;
    updates.avatar_path = null;
  }

  if (upload) {
    const ext = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]).get(avatar.type);
    if (!ext) back("Choose a JPEG, PNG or WebP image.");
    if (avatar.size > 5 * 1024 * 1024) back("Choose a photo up to 5 MB.");
    const path = user.id + "/avatar-" + crypto.randomUUID() + "." + ext;
    try {
      const { error } = await bucket.upload(path, avatar, { contentType: avatar.type });
      if (error) back(error.message);
    } catch (e) {
      unstable_rethrow(e);
      back("Couldn’t upload your photo. Check your connection and try again.");
    }
    uploaded = path;
    updates.avatar_path = path;
  }

  let query = supabase.from("profiles").update(updates).eq("id", user.id);
  if (upload || remove) {
    query = originalPath ? query.eq("avatar_path", originalPath) : query.is("avatar_path", null);
  }
  const { error, data } = await query.select("id").single();
  if (error || !data) {
    if (uploaded) await bucket.remove([uploaded]);
    back("Couldn’t save your profile. Reload and try again.");
  }
  if (previous) {
    const { error } = await bucket.remove([previous]);
    if (error) back("Profile saved. The old photo could not be cleared from storage.");
  }

  revalidatePath("/", "layout");
  redirect("/?message=" + encodeURIComponent("Profile updated."));
}
