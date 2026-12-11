import type { Address } from "@prisma/client";
import { saveAddress, deleteAddress } from "@/app/actions";
import { Field } from "./forms";
export function SavedAddresses({ addresses }: { addresses: Address[] }) {
  return (
    <>
      {addresses.map((a) => (
        <div className="saved-address" key={a.id}>
          <p>
            {a.recipient} · {a.street}, {a.city} {a.postalCode}
          </p>
          <details>
            <summary>Edit address</summary>
            <form action={saveAddress} className="form">
              <input type="hidden" name="id" value={a.id} />
              <Field
                label="Recipient"
                name="recipient"
                required
                defaultValue={a.recipient}
              />
              <Field
                label="Mobile number"
                name="phone"
                required
                defaultValue={a.phone}
              />
              <Field
                label="Street address"
                name="street"
                required
                minLength={8}
                defaultValue={a.street}
              />
              <div className="two-col">
                <Field
                  label="City"
                  name="city"
                  required
                  defaultValue={a.city}
                />
                <Field
                  label="Postal code"
                  name="postalCode"
                  pattern="[0-9]{5}"
                  required
                  defaultValue={a.postalCode}
                />
              </div>
              <button className="button outline">Update address</button>
            </form>
          </details>
          <form action={deleteAddress}>
            <input type="hidden" name="id" value={a.id} />
            <button className="link-button">Delete address</button>
          </form>
        </div>
      ))}
    </>
  );
}
