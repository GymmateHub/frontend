import apiClient, { type ApiResponse } from "@/api/axios";
import { ORGANISATIONS } from "@/api/endpoints";

/** The parts of backend OrganisationResponse (GET /organisations/current, `org:view`) the dashboard reads. */
export interface CurrentOrganisation {
  id: string;
  name: string;
  /** Also the join code members enter in the app. */
  slug: string;
  /** Whether anyone can find the gyms in the member app. Missing on backends from before the directory. */
  directoryListed?: boolean;
}

async function getCurrent(): Promise<ApiResponse<CurrentOrganisation>> {
  const response = await apiClient.get<ApiResponse<CurrentOrganisation>>(ORGANISATIONS.CURRENT);
  return response.data;
}

async function setDirectoryListed(listed: boolean): Promise<ApiResponse<CurrentOrganisation>> {
  const response = await apiClient.put<ApiResponse<CurrentOrganisation>>(ORGANISATIONS.DIRECTORY_LISTING, { listed });
  return response.data;
}

export const organisationAPI = { getCurrent, setDirectoryListed };
