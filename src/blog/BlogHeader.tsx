import { Link } from "react-router-dom";
import { ArrowUpLeft } from "lucide-react";
import { ColorModeToggle } from "@/components/layout/ColorModeToggle";
import { Button } from "@/components/ui/button";
import { getPortfolioUrl } from "@/lib/urls";
import { useAuth } from "@/admin/AuthContext";
export function BlogHeader() {
  const { user, logout } = useAuth();
  return (
    <header className="site-header">
      <div className="page-shell header-inner">
        <Link to="/" className="wordmark">
          <span className="monogram" aria-hidden="true">
            gc.
          </span>
          <span>
            George Cavazos <span className="wordmark-subtitle">Writing</span>
          </span>
        </Link>
        <nav aria-label="Blog navigation" className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <a href={getPortfolioUrl()}>
              <ArrowUpLeft data-icon="inline-start" aria-hidden="true" />
              Portfolio
            </a>
          </Button>
          <ColorModeToggle />
        </nav>
      </div>
      {user?.isOwner && (
        <nav
          aria-label="Private navigation"
          className="page-shell flex items-center gap-2 pb-3"
        >
          <Button asChild variant="ghost">
            <Link to="/">Writing</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/recipes">Recipes</Link>
          </Button>
          <Button
            variant="ghost"
            className="ml-auto"
            onClick={() => void logout()}
          >
            Sign out
          </Button>
        </nav>
      )}
    </header>
  );
}
