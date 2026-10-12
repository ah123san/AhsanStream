import version from '@/public/version.json';
import { viewerApiBase, legacyViewerApiBase, viewerOperations, type ViewerContract } from '@/clients/shared/protocol';
export function viewerContract(nativeEnabled: boolean): ViewerContract {
    return {schemaVersion:1,apiVersion:1,supportedApiVersions:[1],basePath:viewerApiBase,legacyBasePath:legacyViewerApiBase,nativeEnabled,
        productVersion:version.version,channel:version.channel as ViewerContract['channel'],scope:'viewer',operations:[...viewerOperations],
        limits:{responseBytes:2*1024*1024,captionBytes:1024*1024,requestTimeoutMs:15000}};
}
