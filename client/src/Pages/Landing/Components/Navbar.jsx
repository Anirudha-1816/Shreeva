import React from "react";
import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4">
      <Link to="/" className="text-2xl font-bold font-display text-white">
        Shreeva
      </Link>
      <div className="flex items-center gap-6">
        <a
          href="/dashboard"
          className="text-sm text-gray-400 hover:text-white transition-colors"
        >
          Dashboard
        </a>
        <Link
          to="/login"
          className="px-4 py-2 border border-gray-600 text-sm font-medium rounded-lg hover:bg-gray-900 transition-colors"
        >
          Sign In
        </Link>
        <Link
          to="/signup"
          className="px-4 py-2 bg-white text-black text-sm font-medium rounded-lg hover:bg-gray-100 transition-colors"
        >
          Sign Up
        </Link>
      </div>
    </nav>
  );
}