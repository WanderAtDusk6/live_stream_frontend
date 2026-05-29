"use client"

interface LiveStreamLayoutProps {
  children: React.ReactNode
}

const GRID_BACKGROUND_STYLE = {
  backgroundImage:
    "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
  backgroundSize: "50px 50px",
}

export function LiveStreamLayout({ children }: LiveStreamLayoutProps) {
  return (
    <>
      <style>{`
        @keyframes scan {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes glow {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
        @keyframes wave {
          0%, 100% { height: 20%; }
          50% { height: 100%; }
        }
      `}</style>
      <div
        className="fixed inset-0 flex h-screen w-screen flex-col"
        style={GRID_BACKGROUND_STYLE}
      >
        {children}
      </div>
    </>
  )
}
