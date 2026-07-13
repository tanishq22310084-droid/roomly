"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import ThemeToggle from "./ThemeToggle";

export default function Nav({ dbUser }) {
  const pathname = usePathname();

  const needsOnboarding = dbUser && !dbUser.role;

  const links = [{ href: "/listings", label: "Browse rooms" }];
  if (dbUser?.role === "owner") links.push({ href: "/owner/dashboard", label: "My listings" });
  if (dbUser?.role === "tenant") links.push({ href: "/tenant/profile", label: "My preferences" });
  if (dbUser?.role === "admin") links.push({ href: "/admin", label: "Admin" });

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          Roomly
        </Link>
        <nav className="nav-links">
          {links.map((link) => {
            const isActive = pathname === link.href || pathname?.startsWith(link.href + "/");
            return (
              <Link
                key={link.href}
                href={link.href}
                className={isActive ? "nav-link is-active" : "nav-link"}
              >
                {link.label}
              </Link>
            );
          })}

          {needsOnboarding && (
            <Link href="/onboarding" className="nav-alert">
              Finish setup
            </Link>
          )}

          <ThemeToggle />

          {dbUser ? (
            <UserButton afterSignOutUrl="/" />
          ) : (
            <Link href="/sign-in" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
