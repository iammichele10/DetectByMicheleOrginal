import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "@/integrations/firebase/auth-middleware";

// Kept in sync with the former Postgres trigger: the designated admin account
// gets is_admin + has_paid set automatically the first time their profile is read.
const ADMIN_EMAIL = "francismichele90@gmail.com";

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    const ref = context.db.collection("profiles").doc(context.userId);
    const snap = await ref.get();

    if (snap.exists) {
      return { id: snap.id, ...snap.data() };
    }

    // First sign-in: create the profile doc (mirrors the old Postgres trigger).
    const email = String(context.claims.email ?? "");
    const isAdmin = email.toLowerCase() === ADMIN_EMAIL;
    const now = new Date().toISOString();
    const profile = {
      email,
      full_name: (context.claims.name as string | undefined) ?? null,
      avatar_url: (context.claims.picture as string | undefined) ?? null,
      is_admin: isAdmin,
      has_paid: isAdmin,
      created_at: now,
      updated_at: now,
    };
    await ref.set(profile);
    return { id: context.userId, ...profile };
  });

export const getMyScans = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    const snap = await context.db
      .collection("scans")
      .where("user_id", "==", context.userId)
      .orderBy("created_at", "desc")
      .limit(50)
      .get();
    return snap.docs.map((d) => {
      const { full_text, humanized_text, ...rest } = d.data();
      return { id: d.id, ...rest };
    });
  });
