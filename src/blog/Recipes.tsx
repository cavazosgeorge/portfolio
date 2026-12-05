import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { useAuth } from "@/admin/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { ContentState } from "@/components/layout/ContentState";
import { MarkdownRenderer } from "@/components/markdown/MarkdownRenderer";

interface Recipe {
  id: string;
  title: string;
  description: string;
  servings: string;
  content?: string;
}
type RecipeState =
  | { status: "loading" }
  | { status: "ready"; recipes: Recipe[] }
  | { status: "error"; message: string };

function RecipeContent({ slug }: { slug?: string }) {
  const [state, setState] = useState<RecipeState>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/recipes${slug ? `/${encodeURIComponent(slug)}` : ""}`, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? "Recipe not found."
              : response.status === 401 || response.status === 403
                ? "Sign in with your owner account to view recipes."
                : "Recipes could not be loaded. Please try again.",
          );
        }
        const data = await response.json();
        if (!controller.signal.aborted)
          setState({ status: "ready", recipes: slug ? [data] : data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Recipes could not be loaded.",
          });
      });
    return () => controller.abort();
  }, [slug]);

  if (state.status === "loading")
    return (
      <div className="page-shell article-shell">
        <ContentState
          loading
          error={null}
          empty={false}
          retry={() => window.location.reload()}
        />
      </div>
    );
  if (state.status === "error")
    return (
      <div className="page-shell article-shell">
        <Alert>
          <AlertTitle>Unable to open recipes</AlertTitle>
          <AlertDescription>
            <p>{state.message}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Try again
              </Button>
              <Button asChild variant="ghost">
                <Link to="/admin/login">Sign in</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/recipes">All recipes</Link>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    );

  if (slug) {
    const recipe = state.recipes[0];
    return (
      <article className="page-shell article-shell">
        <Button asChild variant="ghost">
          <Link to="/recipes">
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            All recipes
          </Link>
        </Button>
        <header className="article-header">
          <Badge variant="secondary">
            <LockKeyhole aria-hidden="true" />
            Only you
          </Badge>
          <h1 className="mt-5">{recipe.title}</h1>
          <p>{recipe.description}</p>
          <div className="tag-list">
            <Badge variant="outline">Serves {recipe.servings}</Badge>
          </div>
        </header>
        <Separator />
        <MarkdownRenderer content={recipe.content ?? ""} />
        <Separator />
        <footer className="article-footer">
          <Button asChild variant="outline">
            <Link to="/recipes">All recipes</Link>
          </Button>
        </footer>
      </article>
    );
  }

  return (
    <div className="page-shell blog-home">
      <header className="blog-intro">
        <Badge variant="secondary">
          <LockKeyhole aria-hidden="true" />
          Only you
        </Badge>
        <h1 className="mt-5">Recipes</h1>
        <p>
          Your kitchen notes, favorite meals, and adjustments for next time.
        </p>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        {state.recipes.map((recipe) => (
          <Card key={recipe.id}>
            <CardHeader>
              <CardTitle><h2>{recipe.title}</h2></CardTitle>
              <CardDescription>{recipe.description}</CardDescription>
            </CardHeader>
            <CardFooter className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="outline">Serves {recipe.servings}</Badge>
              <Button asChild variant="outline">
                <Link to={`/recipes/${recipe.id}`}>
                  Read recipe
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
      <ContentState
        loading={false}
        error={null}
        empty={!state.recipes.length}
        retry={() => window.location.reload()}
      />
    </div>
  );
}

export function Recipes() {
  const { user, loading } = useAuth();
  const { slug } = useParams();
  const location = useLocation();
  useEffect(() => {
    document.title = "Recipes | George Cavazos";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow, noarchive";
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);
  if (loading)
    return (
      <div className="page-shell article-shell" role="status">
        Checking sign-in…
      </div>
    );
  if (!user)
    return (
      <Navigate
        to="/admin/login"
        state={{ returnTo: location.pathname }}
        replace
      />
    );
  if (!user.isOwner)
    return (
      <div className="page-shell article-shell">
        <Alert>
          <AlertTitle>Owner access required</AlertTitle>
          <AlertDescription>
            This area is only available to the site owner.
          </AlertDescription>
        </Alert>
      </div>
    );
  return <RecipeContent key={slug ?? "index"} slug={slug} />;
}
