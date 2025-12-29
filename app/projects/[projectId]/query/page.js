"use client";

import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../../../contexts/AuthContext";

export default function ProjectQueryPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  const { switchProject } = useAuth();

  useEffect(() => {
    // Switch to this project context
    if (projectId) {
      switchProject(projectId);
    }
    // Redirect to main query builder with project context
    // The query builder at "/" will use the currentProject from context
    router.replace("/");
  }, [projectId, router, switchProject]);

  return null; // This page just redirects
}



