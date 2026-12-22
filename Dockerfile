# Multi-stage build for React/Vite application
FROM node:20.19-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy the rest of the application code
COPY . .

# Build arguments and environment variables (override .env.production when passed)
ARG VITE_API_URL=https://api.gymmatehub.com/api
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_STRIPE_PUBLISHABLE_KEY=
ENV VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY
ARG VITE_SITE_URL=https://gymmatehub.com
ENV VITE_SITE_URL=$VITE_SITE_URL
# Member app links on the public join page (empty until the app is in the stores)
ARG VITE_MEMBER_APP_DOWNLOAD_URL=
ENV VITE_MEMBER_APP_DOWNLOAD_URL=$VITE_MEMBER_APP_DOWNLOAD_URL
ARG VITE_MEMBER_APP_IOS_URL=
ENV VITE_MEMBER_APP_IOS_URL=$VITE_MEMBER_APP_IOS_URL
ARG VITE_MEMBER_APP_ANDROID_URL=
ENV VITE_MEMBER_APP_ANDROID_URL=$VITE_MEMBER_APP_ANDROID_URL

# Build the application (vite build loads .env.production; Docker ENV overrides)
RUN npm run build

# Runtime stage with Nginx
FROM nginx:1.27-alpine

# Copy custom Nginx configuration and security headers
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the built assets from the builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# nginx workers must be able to read every file, whatever modes the build context had
RUN chmod -R a+rX /usr/share/nginx/html

# Expose port 80
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ || exit 1

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
