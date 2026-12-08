import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useThemeReveal } from "@/hooks/useThemeReveal";

const ThemeToggle = () => {
  const { resolvedTheme } = useTheme();
  const switchTheme = useThemeReveal();

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={(e) => switchTheme(resolvedTheme === "dark" ? "light" : "dark", e)}
      className="gap-1.5 text-xs text-muted-foreground hover:text-primary max-[768px]:min-h-11 max-[768px]:min-w-11 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
    >
      <Sun className="h-3.5 w-3.5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-3.5 w-3.5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
};

export default ThemeToggle;
