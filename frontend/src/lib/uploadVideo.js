// Uploads one video straight from the browser to Cloudinary (signed by our server), so big videos never pass through
// the server (hosting platforms reject large request bodies). Resolves { url, publicId }. onProgress(0..100).
export function uploadVideoDirect(file, sig, onProgress) {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("api_key", sig.apiKey);
    fd.append("timestamp", String(sig.timestamp));
    fd.append("signature", sig.signature);
    fd.append("folder", sig.folder);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.cloudName}/video/upload`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => reject(new Error("Video upload failed. Check your internet connection."));
    xhr.onload = () => {
      let j = null;
      try { j = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && j?.secure_url) resolve({ url: j.secure_url, publicId: j.public_id });
      else reject(new Error(j?.error?.message ? `Video upload failed: ${j.error.message}` : "Video upload failed."));
    };
    xhr.send(fd);
  });
}
