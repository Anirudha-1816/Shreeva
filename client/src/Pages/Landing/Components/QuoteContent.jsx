import React from "react";

export default function QuoteContent({ quote, author, supportingText }) {
  return (
    <div className="text-center max-w-2xl mx-auto">
      <blockquote className="text-2xl md:text-3xl font-bold text-gray-800 mb-4 leading-relaxed">
        "{quote || "Show up. Finish what you start."}"
      </blockquote>
      <p className="text-lg text-gray-600 mb-2">— {author || "Shreeva Philosophy"}</p>
      {supportingText && (
        <p className="text-gray-500 mt-4">{supportingText}</p>
      )}
    </div>
  );
}