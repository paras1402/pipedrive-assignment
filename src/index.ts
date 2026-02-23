import dotenv from "dotenv";
import type { PipedrivePerson } from "./types/pipedrive";
import {
  assertEnv,
  buildPersonPayloadFromMappings,
  createPerson,
  searchPersonByName,
  updatePerson,
} from "./utils/pipedrive";

// Load environment variables from .env file
dotenv.config();

// Get API key and company domain from environment variables
const apiKey = process.env.PIPEDRIVE_API_KEY;
const companyDomain = process.env.PIPEDRIVE_COMPANY_DOMAIN;

const syncPdPerson = async (): Promise<PipedrivePerson> => {
  try {
    const { apiKey: apiKeyValue, baseUrl } = assertEnv(
      apiKey,
      companyDomain,
    );

    const { bodyForApi, nameForLookup } = buildPersonPayloadFromMappings();

    // First, try to find an existing person by name
    const existingPerson = await searchPersonByName(
      baseUrl,
      apiKeyValue,
      nameForLookup,
    );

    if (existingPerson) {
      // Update the existing person
      return await updatePerson(
        baseUrl,
        apiKeyValue,
        existingPerson.id,
        bodyForApi,
      );
    }

    // Otherwise, create a new one
    return await createPerson(baseUrl, apiKeyValue, bodyForApi);
  } catch (error) {
    if (error instanceof Error) {
      console.error("Error while syncing Pipedrive person:", error.message);
      throw error;
    }

    console.error("Unexpected error while syncing Pipedrive person:", error);
    throw new Error(
      "Unexpected error occurred in syncPdPerson. See logs for details.",
    );
  }
};

syncPdPerson()
  .then((person) => {
    console.log("Synced Pipedrive person:", person);
  })
  .catch((error) => {
    console.error("Failed to sync Pipedrive person:", error);
  });
