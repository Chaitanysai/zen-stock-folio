import { Moon, Sun } from "lucide-react";
import { useThemeSwitch } from "@/hooks/useThemeSwitch";
import { Button } from "@/components/ui/button";

const ThemeToggle = () => {
  const { dark, toggle } = useThemeSwitch();

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      className="gap-1.5 text-xs text-muted-foreground hover:text-primary"
    >
      <Sun className="h-3.5 w-3.5 rotate-0 scale-100 motion-safe:transition-transform dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-3.5 w-3.5 rotate-90 scale-0 motion-safe:transition-transform dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Switch to {dark ? "light" : "dark"} theme</span>
    </Button>
  );
};

export default ThemeToggle;
