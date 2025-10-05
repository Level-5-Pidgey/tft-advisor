# TFT Advisor

I suck at deciding what composition to go during my TFT games, so I made this app to help me pick based on stats provided by websites such as MetaTFT.

This app is a full-stack application built with the following technologies:

*   **Frontend:** React, Vite, TypeScript, Tailwind CSS
*   **Backend:** Bun, Hono, TypeScript
*   **Package Manager:** bun

It provides the following features:

*   **Composition Recommendations:** Get recommendations for powerful TFT compositions based on the current meta.
*   **Item Recommendations:** Find the best items for your champions.
*   **Champion Information:** View detailed information about champions and their traits.
*   **Owned Champions and Items:** Keep track of your current champions and items to get personalized recommendations.

## Getting Started

To get a local copy up and running, follow these simple steps.

### Prerequisites

*   Bun
    ```sh
    curl -fsSL https://bun.sh/install | bash
    ```

### Installation

1.  Clone the repo
    ```sh
    git clone https://github.com/your_username/tft-advisor.git
    ```
2.  Install BUN packages
    ```sh
    bun install
    ```

### Running the Application

To run the application locally, you need to start both the frontend and the backend server. The following command will start both concurrently:

```sh
bun run dev:full
```

This will start the backend server on `http://localhost:3000` and the frontend development server on `http://localhost:5173`.

## Project Structure

The project is organized as a monorepo with the frontend and backend code in separate directories.

*   `src/`: Contains the frontend React application.
*   `server/`: Contains the backend Hono server.
*   `public/`: Contains static assets for the frontend.
*   `package.json`: Defines the project's dependencies and scripts.
