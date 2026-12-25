export function schoolDomains(email?: string) {
  const domain = email?.split("@")[1]?.toLowerCase() ?? "";
  return domain === "jh.edu" || domain === "jhu.edu"
    ? ["jhu.edu", "jh.edu"]
    : [domain];
}
