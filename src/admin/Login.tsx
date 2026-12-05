import { useState } from "react";
import { Box, Container, VStack, Text, Input, Button } from "@chakra-ui/react";
import { useAuth } from "./AuthContext";
import { useLocation, useNavigate } from "react-router-dom";

export function Login({
  defaultDestination = "/admin",
}: {
  defaultDestination?: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const success = await login(email, password);
    setLoading(false);

    if (success) {
      const returnTo = location.state?.returnTo;
      navigate(
        typeof returnTo === "string" && /^\/recipes(?:\/|$)/.test(returnTo)
          ? returnTo
          : defaultDestination,
        { replace: true },
      );
    } else {
      setError("Invalid email or password");
    }
  };

  return (
    <Box minH="100vh" bg="var(--bg-primary)" display="flex" alignItems="center">
      <Container maxW="400px">
        <Box
          p={8}
          bg="var(--bg-secondary)"
          borderRadius="xl"
          border="1px solid"
          borderColor="var(--overlay-medium)"
        >
          <VStack gap={6} as="form" onSubmit={handleSubmit}>
            <Text
              fontSize="2xl"
              fontFamily="var(--font-display)"
              fontWeight="600"
              color="var(--text-primary)"
            >
              Admin Login
            </Text>

            {error && (
              <Text role="alert" color="var(--danger-text)" fontSize="sm">
                {error}
              </Text>
            )}

            <Box w="100%">
              <label className="form-label" htmlFor="admin-email">
                Email
              </label>
              <Input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                bg="var(--bg-primary)"
                border="1px solid"
                borderColor="var(--overlay-medium)"
                color="var(--text-primary)"
                _focus={{
                  borderColor: "var(--glow-cyan)",
                  boxShadow: "0 0 0 1px var(--glow-cyan)",
                }}
                required
              />
            </Box>

            <Box w="100%">
              <label className="form-label" htmlFor="admin-password">
                Password
              </label>
              <Input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                bg="var(--bg-primary)"
                border="1px solid"
                borderColor="var(--overlay-medium)"
                color="var(--text-primary)"
                _focus={{
                  borderColor: "var(--glow-cyan)",
                  boxShadow: "0 0 0 1px var(--glow-cyan)",
                }}
                required
              />
            </Box>

            <Button
              type="submit"
              w="100%"
              bg="var(--glow-cyan)"
              color="var(--text-on-accent)"
              fontFamily="var(--font-mono)"
              fontWeight="600"
              _hover={{ opacity: 0.9 }}
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </VStack>
        </Box>
      </Container>
    </Box>
  );
}
