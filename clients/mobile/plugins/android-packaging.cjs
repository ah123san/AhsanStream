const fs=require('node:fs/promises');
const path=require('node:path');
const marker='// AHSAN_ANDROID_PACKAGING_V1';
const gradleChecksum='b266d5ff6b90eada6dc3b20cb090e3731302e553a27c5d3e4df1f0d76beaff06';
function patchGradle(text){
 if(text.includes(marker)){
  if(!text.includes('signingConfig signingConfigs.ahsanRelease')||!text.includes("applicationIdSuffix '.preview'"))throw new Error('Existing Android packaging block is incomplete.');
  return text;
 }
 const signing=`        ahsanRelease {
            def keyPath = System.getenv('AHSAN_ANDROID_KEYSTORE_PATH')
            if (keyPath) storeFile file(keyPath)
            storePassword System.getenv('AHSAN_ANDROID_STORE_PASSWORD')
            keyAlias System.getenv('AHSAN_ANDROID_KEY_ALIAS')
            keyPassword System.getenv('AHSAN_ANDROID_KEY_PASSWORD')
        }
`;
 const replacements=[['    signingConfigs {','    signingConfigs {\n'+signing],['            signingConfig signingConfigs.debug\n            def enableShrinkResources','            signingConfig signingConfigs.ahsanRelease\n            def enableShrinkResources']];
 for(const [before,after] of replacements){if(text.split(before).length!==2)throw new Error('Unsupported Android template; refusing to guess release signing.');text=text.replace(before,after);}
 const boundary='        }\n    }\n    packagingOptions {';
 if(text.split(boundary).length!==2)throw new Error('Unsupported Android buildTypes boundary.');
 text=text.replace(boundary,`        }
        preview {
            initWith release
            signingConfig signingConfigs.debug
            applicationIdSuffix '.preview'
            versionNameSuffix '-preview'
            matchingFallbacks = ['release']
            resValue 'string', 'app_name', 'Ahsan Stream Preview'
        }
    }
    packagingOptions {`);
 return text+`
${marker}
def ahsanValidateReleaseSigning = tasks.register('validateAhsanReleaseSigning') {
    doLast {
        def required = ['AHSAN_ANDROID_KEYSTORE_PATH', 'AHSAN_ANDROID_STORE_PASSWORD', 'AHSAN_ANDROID_KEY_ALIAS', 'AHSAN_ANDROID_KEY_PASSWORD']
        if (required.any { !System.getenv(it)?.trim() }) {
            throw new GradleException('Owner signing is required for release. Use assemblePreview for an internal testing APK.')
        }
        if (!file(System.getenv('AHSAN_ANDROID_KEYSTORE_PATH')).isFile()) {
            throw new GradleException('Owner signing file unavailable. Signing values are not printed.')
        }
    }
}
tasks.configureEach {
    if (name == 'validateSigningRelease') dependsOn(ahsanValidateReleaseSigning)
}
`;
}
function patchWrapper(text){
 if(!text.includes('distributionUrl=https\\://services.gradle.org/distributions/gradle-9.3.1-bin.zip'))throw new Error('Review the official checksum after any Gradle version change.');
 if(/distributionSha256Sum=/.test(text)){if(!text.includes('distributionSha256Sum='+gradleChecksum))throw new Error('Unexpected Gradle checksum.');return text;}
 return text.replace(/\s*$/,'\n')+'distributionSha256Sum='+gradleChecksum+'\n';
}
function plugin(config){
 const {withAppBuildGradle,withDangerousMod}=require('expo/config-plugins');
 config=withAppBuildGradle(config,c=>{if(c.modResults.language!=='groovy')throw new Error('The existing Groovy Android template is required.');c.modResults.contents=patchGradle(c.modResults.contents);return c;});
 return withDangerousMod(config,['android',async c=>{const file=path.join(c.modRequest.platformProjectRoot,'gradle/wrapper/gradle-wrapper.properties');await fs.writeFile(file,patchWrapper(await fs.readFile(file,'utf8')));return c;}]);
}
module.exports=plugin;
module.exports.patchGradle=patchGradle;
module.exports.patchWrapper=patchWrapper;
