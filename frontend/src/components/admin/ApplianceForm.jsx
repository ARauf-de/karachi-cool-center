import { useEffect, useState } from "react";
import CustomerPicker from "./CustomerPicker";
import Modal from "../ui/Modal";
import { Field } from "../ui/Field";
import Button from "../ui/Button";
import { applianceApi } from "../../services/applianceApi";
import { useToast } from "../../context/ToastContext";

export const APPLIANCE_TYPES = ["Split AC", "Window AC", "Floor Standing AC", "Refrigerator", "Deep Freezer", "Water Dispenser", "Water Cooler", "Washing Machine", "Other"];
const EMPTY = { owner: "", applianceName: "", applianceType: "Split AC", applianceCompany: "", applianceModel: "" };

// Add / edit one appliance. Used from the customer pages and from the New repair form.
export default function ApplianceForm({ open, onClose, appliance, fixedOwner, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setErrors({});
    const unk = (v) => (v === "Unknown" ? "" : v || "");
    setF(appliance
      ? { owner: appliance.owner?._id || appliance.owner || "", applianceName: appliance.applianceName, applianceType: appliance.applianceType, applianceCompany: unk(appliance.applianceCompany), applianceModel: unk(appliance.applianceModel) }
      : { ...EMPTY, owner: fixedOwner?._id || "" });
  }, [open, appliance, fixedOwner]);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };
  // Picking the type fills the name when the name is still empty or was auto-filled.
  const setType = (e) => setF((p) => ({ ...p, applianceType: e.target.value, applianceName: !p.applianceName || p.applianceName === p.applianceType ? e.target.value : p.applianceName }));

  const save = async () => {
    const v = {};
    if (!f.owner) v.owner = "Select the customer who owns this appliance";
    if (!f.applianceName.trim()) v.applianceName = "Required";
    setErrors(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const { owner, ...rest } = f;
      if (appliance) await applianceApi.update(appliance._id, rest); // ownership can't be changed by the backend
      else await applianceApi.create({ owner, ...rest });
      toast.success(appliance ? "Appliance updated" : "Appliance added");
      onSaved?.(); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const ownerLocked = !!appliance || !!fixedOwner;
  return (
    <Modal open={open} onClose={onClose} title={appliance ? "Edit appliance" : "Add appliance"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{appliance ? "Save changes" : "Add appliance"}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {ownerLocked ? <div><span className="label">Customer</span><div className="input bg-slate-50 font-semibold">{(fixedOwner || appliance?.owner)?.customerName}</div></div>
            : <CustomerPicker value={f.owner} onChange={(id) => { setF((p) => ({ ...p, owner: id })); setErrors((p) => ({ ...p, owner: undefined })); }} error={errors.owner} label="Owner" />}
        </div>
        <Field as="select" label="Type" required value={f.applianceType} onChange={setType}>
          {[...new Set([f.applianceType, ...APPLIANCE_TYPES].filter(Boolean))].map((t) => <option key={t}>{t}</option>)}
        </Field>
        <Field label="Appliance name" required value={f.applianceName} onChange={set("applianceName")} error={errors.applianceName} placeholder="e.g. Bedroom AC" maxLength={100} />
        <Field label="Brand" value={f.applianceCompany} onChange={set("applianceCompany")} maxLength={60} hint="Optional" />
        <Field label="Model" value={f.applianceModel} onChange={set("applianceModel")} maxLength={60} hint="Optional" />
      </div>
    </Modal>
  );
}
