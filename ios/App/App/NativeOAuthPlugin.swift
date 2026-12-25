import AuthenticationServices
import Capacitor
import Foundation
import UIKit

@objc(NativeOAuthPlugin)
public class NativeOAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "NativeOAuthPlugin"
    public let jsName = "NativeOAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startAuthSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelAuthSession", returnType: CAPPluginReturnPromise),
    ]

    private var activeSession: ASWebAuthenticationSession?
    private var activeCall: CAPPluginCall?
    private var activeCallbackScheme: String?

    @objc func startAuthSession(_ call: CAPPluginCall) {
        guard let urlString = call.getString("url"),
              let url = URL(string: urlString),
              let scheme = url.scheme?.lowercased(),
              scheme == "https",
              let host = url.host,
              !host.isEmpty else {
            call.reject("A valid HTTPS authentication URL is required.")
            return
        }

        let callbackScheme = (call.getString("callbackScheme") ?? "com.calothrix.app")
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()

        guard !callbackScheme.isEmpty,
              callbackScheme != "http",
              callbackScheme != "https",
              callbackScheme != "javascript",
              callbackScheme != "data",
              callbackScheme != "file" else {
            call.reject("A valid custom callback URL scheme is required.")
            return
        }

        let prefersEphemeral = call.getBool("prefersEphemeralWebBrowserSession") ?? false

        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                call.reject("Authentication plugin is unavailable.")
                return
            }

            // Cancel any stale session before launching a new one.
            self.finishActiveSession(withCanceledResult: true)

            self.activeCall = call
            self.activeCallbackScheme = callbackScheme

            let session = ASWebAuthenticationSession(
                url: url,
                callbackURLScheme: callbackScheme
            ) { [weak self] callbackURL, error in
                DispatchQueue.main.async {
                    guard let self = self,
                          let currentCall = self.activeCall else {
                        return
                    }
                    let expectedScheme = self.activeCallbackScheme ?? callbackScheme
                    self.activeSession = nil
                    self.activeCall = nil
                    self.activeCallbackScheme = nil

                    if let error = error {
                        if let authError = error as? ASWebAuthenticationSessionError,
                           authError.code == .canceledLogin {
                            currentCall.resolve(["canceled": true])
                            return
                        }
                        currentCall.reject("Could not complete sign-in. Please try again.")
                        return
                    }

                    guard let callbackURL = callbackURL else {
                        currentCall.resolve(["canceled": true])
                        return
                    }

                    guard callbackURL.scheme?.lowercased() == expectedScheme,
                          expectedScheme != "com.calothrix.app" || callbackURL.host?.lowercased() == "auth" else {
                        currentCall.reject("Unexpected sign-in redirect received.")
                        return
                    }

                    currentCall.resolve([
                        "canceled": false,
                        "url": callbackURL.absoluteString,
                    ])
                }
            }

            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = prefersEphemeral
            self.activeSession = session

            if !session.start() {
                self.activeSession = nil
                self.activeCall = nil
                self.activeCallbackScheme = nil
                call.reject("Could not open the system sign-in sheet.")
            }
        }
    }

    @objc func cancelAuthSession(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.finishActiveSession(withCanceledResult: true)
            call.resolve()
        }
    }

    private func finishActiveSession(withCanceledResult shouldResolveCanceled: Bool) {
        let existingSession = activeSession
        let existingCall = activeCall
        activeSession = nil
        activeCall = nil
        activeCallbackScheme = nil

        existingSession?.cancel()
        if shouldResolveCanceled, let existingCall = existingCall {
            existingCall.resolve(["canceled": true])
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        if let window = bridge?.viewController?.view.window {
            return window
        }
        let scenes = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
        if let foregroundScene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first {
            if let keyWindow = foregroundScene.windows.first(where: { $0.isKeyWindow }) {
                return keyWindow
            }
            if let anyWindow = foregroundScene.windows.first {
                return anyWindow
            }
            return UIWindow(windowScene: foregroundScene)
        }
        return ASPresentationAnchor()
    }
}
