import { createClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

import {
  ANTONY,
  createJobAs,
  deleteSignedUpUser,
  PASSWORD,
  readAsService,
  readJobAsService,
  signIn,
  signOut,
  signUp,
} from "../testing/index.js"
import { supabase } from "./client.js"
import {
  deleteJob,
  fetchJobDetail,
  fetchJobForEdit,
  updateJob,
} from "./jobs.js"

const TEST_TIMEOUT_MS = 60000
const AGREED = 300
const OFFER = { kind: "fixed", amount_min: AGREED, currency: "EUR" }
const ADDRESS = {
  label: "Via Roma 10, Firenze, Toscana",
  street: "Via Roma",
  house_number: "10",
  postcode: "50123",
  lat: 43.77,
  lng: 11.25,
  place_ref: "N7",
}

async function account(label) {
  const id = crypto.randomUUID()
  const email = `vitest-${label}-${id}@vaitu.local`
  const userId = await signUp({ email, fullName: `Vitest ${label}` })
  return { userId, login: { email, password: PASSWORD } }
}

describe("where a job is", () => {
  let poster
  let colleague
  let jobId

  beforeAll(async () => {
    poster = await account("host")
    colleague = await account("helper")
    jobId = await createJobAs(poster.login, crypto.randomUUID(), undefined, {
      location: "Firenze",
      city: "Firenze",
      address: ADDRESS,
      pay: OFFER,
      seeking: "assistant",
    })
  }, TEST_TIMEOUT_MS)

  afterAll(async () => {
    await deleteSignedUpUser(poster.userId)
    await deleteSignedUpUser(colleague.userId)
    await signOut()
  }, TEST_TIMEOUT_MS)

  test(
    "shows its town to anyone, and its address to the poster",
    async () => {
      await signIn(poster.login)
      const row = await fetchJobForEdit(jobId)
      expect(row.city).toBe("Firenze")
      expect(row.job_addresses).toMatchObject({ label: ADDRESS.label })
      expect((await fetchJobDetail(jobId)).job.address).toBe(ADDRESS.label)

      await signIn(ANTONY)
      expect((await fetchJobDetail(jobId)).job.address).toBeNull()
      const { data } = await supabase
        .from("job_addresses")
        .select("label")
        .eq("job_id", jobId)
      expect(data).toEqual([])
    },
    TEST_TIMEOUT_MS,
  )

  test(
    "keeps the address from visitors",
    async () => {
      const visitor = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false } },
      )
      const { error } = await visitor
        .from("job_addresses")
        .select("label")
        .eq("job_id", jobId)
      expect(error).not.toBeNull()
    },
    TEST_TIMEOUT_MS,
  )

  test(
    "lets nobody but the poster write it",
    async () => {
      await signIn(ANTONY)
      await supabase
        .from("job_addresses")
        .update({ label: "Somewhere else" })
        .eq("job_id", jobId)
      const [row] = await readAsService("job_addresses", "job_id", jobId)
      expect(row.label).toBe(ADDRESS.label)
    },
    TEST_TIMEOUT_MS,
  )

  test(
    "shows the address to the colleague the poster selected",
    async () => {
      await signIn(colleague.login)
      const { data, error } = await supabase
        .from("applications")
        .insert({
          job_id: jobId,
          applicant_id: colleague.userId,
          motivation: "Available",
        })
        .select("id")
        .single()
      if (error) throw error
      expect((await fetchJobDetail(jobId)).job.address).toBeNull()

      await signIn(poster.login)
      await supabase
        .from("applications")
        .update({ status: "shortlisted" })
        .eq("id", data.id)
      const { error: assignError } = await supabase.rpc("assign_winner", {
        p_job_id: jobId,
        p_application_id: data.id,
        p_agreed_amount: AGREED,
      })
      if (assignError) throw assignError

      await signIn(colleague.login)
      expect((await fetchJobDetail(jobId)).job.address).toBe(ADDRESS.label)
    },
    TEST_TIMEOUT_MS,
  )

  test(
    "drops the address for a place typed in",
    async () => {
      await signIn(poster.login)
      const row = await fetchJobForEdit(jobId)
      await updateJob(jobId, {
        ...row,
        pay: OFFER,
        location: "Villa Artimino",
        city: "",
        address: null,
      })
      expect(await readAsService("job_addresses", "job_id", jobId)).toEqual([])
      await updateJob(jobId, { ...row, pay: OFFER, address: ADDRESS })
      expect(
        await readAsService("job_addresses", "job_id", jobId),
      ).toHaveLength(1)
    },
    TEST_TIMEOUT_MS,
  )

  test(
    "forgets where a deleted job was",
    async () => {
      await signIn(poster.login)
      await deleteJob(jobId)

      expect(await readAsService("job_addresses", "job_id", jobId)).toEqual([])
      const job = await readJobAsService(jobId)
      expect(job.deleted_at).not.toBeNull()
      expect(job.city).toBeNull()
    },
    TEST_TIMEOUT_MS,
  )
})
