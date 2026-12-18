export const instant = false;

export default function SignLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6">
      {children}
    </div>
  );
}